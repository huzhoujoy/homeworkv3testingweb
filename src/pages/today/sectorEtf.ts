/**
 * 板块对应代表 ETF 映射（纯前端 Mock 测算口径）。
 * ETF 当日涨跌幅：以该板块在库成分股的市值加权涨跌为基础，叠加极小的确定性跟踪偏差，
 * 保证数据自洽可复现，不伪造外部实时行情。
 */
export interface SectorEtfQuote {
  etfCode: string;
  etfName: string;
  etfChangePct: number;
  sectorChangePct: number;
}

interface EtfMeta {
  etfCode: string;
  etfName: string;
}

const US_SECTOR_ETF: Record<string, EtfMeta> = {
  半导体: { etfCode: 'SMH', etfName: 'VanEck半导体ETF' },
  半导体存储: { etfCode: 'SMH', etfName: 'VanEck半导体ETF' },
  半导体设备: { etfCode: 'SOXX', etfName: 'iShares半导体ETF' },
  软件与云: { etfCode: 'IGV', etfName: 'iShares软件ETF' },
  软件与EDA: { etfCode: 'IGV', etfName: 'iShares软件ETF' },
  互联网平台: { etfCode: 'FDN', etfName: '互联网ETF' },
  创新药: { etfCode: 'XBI', etfName: 'SPDR生物科技ETF' },
  消费服务: { etfCode: 'XLY', etfName: '非必需消费ETF' },
  必选消费: { etfCode: 'XLP', etfName: '必需消费ETF' },
  综合金融: { etfCode: 'XLF', etfName: '金融ETF' },
};

const CN_SECTOR_ETF: Record<string, EtfMeta> = {
  半导体: { etfCode: '512480', etfName: '半导体ETF' },
  半导体设备: { etfCode: '159516', etfName: '半导体设备ETF' },
  光模块: { etfCode: '515880', etfName: '通信ETF(光模块权重高)' },
  白酒消费: { etfCode: '512690', etfName: '酒ETF' },
  家电消费: { etfCode: '159996', etfName: '家电ETF' },
  消费电子与互连: { etfCode: '159732', etfName: '消费电子ETF' },
  动力与储能电池: { etfCode: '159755', etfName: '电池ETF' },
  新能源汽车: { etfCode: '515030', etfName: '新能源车ETF' },
  光伏新能源: { etfCode: '515790', etfName: '光伏ETF' },
  银行: { etfCode: '512800', etfName: '银行ETF' },
  非银金融科技: { etfCode: '512880', etfName: '证券ETF' },
  有色金属: { etfCode: '512400', etfName: '有色金属ETF' },
  公用事业: { etfCode: '159611', etfName: '电力ETF' },
  创新药: { etfCode: '159992', etfName: '创新药ETF' },
  工业自动化: { etfCode: '562500', etfName: '机器人ETF' },
  CXO研发外包: { etfCode: '512290', etfName: '生物医药ETF' },
  软件与云: { etfCode: '515230', etfName: '软件ETF' },
};

export function getSectorEtfQuote(
  sector: string,
  market: string,
  sectorStocks: { marketCapB: number; priceChange1D: number }[],
): SectorEtfQuote {
  const isCn = market === 'CN' || /^(SH|SZ)\b/.test(market);
  const meta =
    (isCn ? CN_SECTOR_ETF[sector] : US_SECTOR_ETF[sector]) ??
    (isCn
      ? { etfCode: '510300', etfName: '沪深300ETF(近似基准)' }
      : { etfCode: 'SPY', etfName: '标普500ETF(近似基准)' });

  const totalMcap = sectorStocks.reduce((acc, s) => acc + Math.max(0, s.marketCapB), 0);
  const rawSectorChg =
    totalMcap > 0
      ? sectorStocks.reduce((acc, s) => acc + s.priceChange1D * Math.max(0, s.marketCapB), 0) / totalMcap
      : sectorStocks.reduce((acc, s) => acc + s.priceChange1D, 0) / Math.max(1, sectorStocks.length);
  const sectorChangePct = Number(rawSectorChg.toFixed(2));

  // 确定性跟踪偏差（±0.12% 内），仅用于 Mock 区分 ETF 净值表现与板块加权均值
  const seed = Array.from(meta.etfCode).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const trackingDiff = (((seed % 5) - 2) * 6) / 100;
  const etfChangePct = Number((rawSectorChg + trackingDiff).toFixed(2));

  return { ...meta, sectorChangePct, etfChangePct };
}
