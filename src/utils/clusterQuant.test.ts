import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FALLBACK_CORR,
  computeEffectiveBets,
  countVolumeSignals,
  evaluateAndSortClusterRows,
  findLowestCorrReplacement,
  getHighCorrelationPairs,
  isClusterCrowded,
} from './clusterQuant.ts';
import type {
  ClusterCorrelationPair,
  ClusterHierarchyData,
  ClusterProfile,
  ClusterScatterPoint,
} from '../types/clusters.ts';

function makeCluster(overrides: Partial<ClusterProfile> & { clusterId: string; name: string }): ClusterProfile {
  return {
    market: 'US',
    dominantCategory: 'OFFENSIVE',
    mode: 'hybrid',
    featureSummary: 'summary',
    crowdingScore: 40,
    breadthPct: 60,
    ret5dPct: 1,
    ret20dPct: 3,
    ret60dPct: 8,
    retSeasonPct: 10,
    turnoverSharePct: 20,
    maxDrawdownPct: -10,
    ...overrides,
  };
}

describe('clusterQuant', () => {
  it('flags crowding via OR rule across hierarchy flag, crowdingScore, cap, and stressRiskContribPct', () => {
    assert.equal(
      isClusterCrowded({ crowdingScore: 74, weightPct: 35, maxClusterCapPct: 35, stressRiskContribPct: 45 }),
      false,
    );
    assert.equal(
      isClusterCrowded({ crowdingScore: 75, weightPct: 10, maxClusterCapPct: 35 }),
      true,
    );
    assert.equal(
      isClusterCrowded({ crowdingScore: 30, weightPct: 35.1, maxClusterCapPct: 35 }),
      true,
    );
    assert.equal(
      isClusterCrowded({ crowdingScore: 30, weightPct: 20, maxClusterCapPct: 35, stressRiskContribPct: 45.1 }),
      true,
    );
    assert.equal(
      isClusterCrowded({ hboxIsCrowded: true, crowdingScore: 10, weightPct: 5, maxClusterCapPct: 35 }),
      true,
    );
  });

  it('sorts rows by weightPct desc (>0.05% diff), falling back to stressRiskContribPct or crowdingScore', () => {
    const clusters = [
      makeCluster({ clusterId: 'c1', name: 'A', crowdingScore: 80 }),
      makeCluster({ clusterId: 'c2', name: 'B', crowdingScore: 50, stressRiskContribPct: 60 }),
      makeCluster({ clusterId: 'c3', name: 'C', crowdingScore: 65 }),
    ];
    const hierarchy: ClusterHierarchyData = {
      maxClusterCapPct: 35,
      boxes: [
        { clusterId: 'c1', name: 'A', currentWeightPct: 15.0, members: [] },
        { clusterId: 'c2', name: 'B', currentWeightPct: 20.0, members: [] },
        { clusterId: 'c3', name: 'C', currentWeightPct: 20.02, members: [] },
      ],
    };
    const rows = evaluateAndSortClusterRows(clusters, hierarchy, []);
    // c3 and c2 are within 0.05%, so c3 (crowdingScore 65) beats c2 (stressRiskContribPct 60)
    assert.deepEqual(rows.map((r) => r.cluster.clusterId), ['c3', 'c2', 'c1']);
    assert.equal(computeEffectiveBets(clusters, hierarchy), 3);
    assert.equal(computeEffectiveBets(clusters, hierarchy, 7), 7);
  });

  it('finds lowest-corr replacement cluster, falls back to 0.4 when pair missing, and prioritizes PASS members without redline', () => {
    const clusters = [
      makeCluster({ clusterId: 'src', name: 'Source' }),
      makeCluster({ clusterId: 'mid', name: 'Mid' }),
      makeCluster({ clusterId: 'low', name: 'Low', dominantCategory: 'DEFENSIVE' }),
    ];
    const correlations: ClusterCorrelationPair[] = [
      { clusterA: 'Source', clusterB: 'Mid', corr: 0.72, delta20d: 0.1 },
      { clusterA: 'Source', clusterB: 'Low', corr: 0.12, delta20d: -0.02 },
    ];
    const hierarchy: ClusterHierarchyData = {
      boxes: [
        {
          clusterId: 'low',
          name: 'Low',
          currentWeightPct: 6,
          members: [
            { ticker: 'FAIL1', name: 'Fail', weightPct: 2, auditStatus: 'FAIL', redlineSummary: 'Risk' },
            { ticker: 'PASS_RED', name: 'Redline', weightPct: 1, auditStatus: 'PASS', redlineSummary: 'Unlock' },
            { ticker: 'PASS1', name: 'Pass One', weightPct: 3, auditStatus: 'PASS' },
            { ticker: 'PASS2', name: 'Pass Two', weightPct: 0, auditStatus: 'PASS' },
            { ticker: 'PASS3', name: 'Pass Three', weightPct: 0, auditStatus: 'PASS' },
          ],
        },
      ],
    };
    const res = findLowestCorrReplacement('src', clusters, correlations, hierarchy, []);
    assert.ok(res);
    assert.equal(res.targetClusterId, 'low');
    assert.equal(res.corr, 0.12);
    assert.equal(res.usedDefaultCorr, false);
    assert.deepEqual(res.candidates.map((c) => c.ticker), ['PASS1', 'PASS2']);

    // Missing pair falls back to 0.4 and falls back to points if no PASS hierarchy members
    const pts: ClusterScatterPoint[] = [
      { ticker: 'PT1', name: 'Point1', x: 1, y: 2, weightPct: 1, marketCapOrSignal: 1, clusterId: 'mid', clusterName: 'Mid', seasonCategory: 'OFFENSIVE' },
    ];
    const missingRes = findLowestCorrReplacement('src', [clusters[0], clusters[1]], [], undefined, pts);
    assert.ok(missingRes);
    assert.equal(missingRes.corr, DEFAULT_FALLBACK_CORR);
    assert.equal(missingRes.usedDefaultCorr, true);
    assert.deepEqual(missingRes.candidates.map((c) => c.ticker), ['PT1']);
  });

  it('filters high-correlation pairs by corr >= 0.65 OR delta20d >= 0.15, sorts desc, limits to 5', () => {
    const pairs: ClusterCorrelationPair[] = [
      { clusterA: 'A', clusterB: 'B', corr: 0.72, delta20d: 0.01 },
      { clusterA: 'A', clusterB: 'C', corr: 0.48, delta20d: 0.16 },
      { clusterA: 'A', clusterB: 'D', corr: 0.64, delta20d: 0.14 },
      { clusterA: 'B', clusterB: 'C', corr: 0.85, delta20d: 0.02 },
      { clusterA: 'B', clusterB: 'D', corr: 0.66, delta20d: 0.05 },
      { clusterA: 'C', clusterB: 'D', corr: 0.78, delta20d: 0.2 },
      { clusterA: 'D', clusterB: 'E', corr: 0.65, delta20d: 0 },
    ];
    const top5 = getHighCorrelationPairs(pairs, 5);
    assert.equal(top5.length, 5);
    assert.deepEqual(
      top5.map((p) => p.corr),
      [0.85, 0.78, 0.72, 0.66, 0.65],
    );
  });

  it('counts unique detected volume signals from hierarchy', () => {
    const hierarchy: ClusterHierarchyData = {
      boxes: [
        {
          clusterId: 'a',
          name: 'A',
          currentWeightPct: 10,
          members: [
            { ticker: 'NVDA', name: '英伟达', weightPct: 10, auditStatus: 'PASS', volumeSignal: { detected: true } },
            { ticker: 'MSFT', name: '微软', weightPct: 5, auditStatus: 'PASS', volumeSignal: { detected: false } },
          ],
        },
        {
          clusterId: 'b',
          name: 'B',
          currentWeightPct: 5,
          members: [
            { ticker: 'NVDA', name: '英伟达', weightPct: 10, auditStatus: 'PASS', volumeSignal: { detected: true } },
            { ticker: 'MU', name: '美光', weightPct: 0, auditStatus: 'FAIL', volumeSignal: { detected: true } },
          ],
        },
      ],
    };
    assert.equal(countVolumeSignals(hierarchy), 2);
  });
});
