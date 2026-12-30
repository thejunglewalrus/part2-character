// Made by tools/progress.cjs. Don't edit: a rerun of the simulation replaces it.
// One new Ark Booster character in Korea, played free and solo with everything done, week
// by week from day one: Combat Power and average item level, the middle of 120 runs.
// luck: 8 of 10 runs need between m - 0.46 x root of m and m + 0.56 x root of m weeks,
// where the curve says m.
(function(global){
  'use strict';
  const data={
    ran:'2026-12-29',odds:'December 30, 2026',who:'one new character, free, solo, everything done',
    luck:[0.46,0.56],
    power:[2404,2711,2899,3035,3164,3292,3403,3509,3607,3688,3764,3826,3891,3984,4074,4132,4191,4245,4316,4358,4409,4465,4569,4629,4682,4825,4878,4953,4991,5066,5127,5167,5221,5282,5360,5460,5570,5754,5861,5965,6086,6240,6350,6469,6628,6766,6948,7133,7276,7505,7681,7849,7950],
    level:[1725.3,1734.4,1743.8,1749.4,1753.8,1757.5,1760.6,1764.4,1767.5,1770,1771.6,1772.8,1774.1,1774.7,1775.6,1776.2,1777.2,1778.1,1779.1,1780,1780.9,1782.5,1784.1,1785.3,1786.9,1788.1,1789.4,1790.6,1791.6,1792.5,1793.4,1794.4,1795.3,1796.2,1797.2,1797.8,1798.8,1799.7,1801.2,1802.8,1804.4,1805.6,1806.6,1808.1,1809.4,1811.2,1812.5,1813.8,1815,1816.9,1817.8,1819.1,1820]
  };
  if(typeof module!=='undefined'&&module.exports)module.exports=data;
  else global.ProgressData=data;
})(globalThis);
