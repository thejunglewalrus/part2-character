// Data and pure calculations. Keep the transfer table independent of the wardrobe.
(function (global) {
  'use strict';
  const sources = ['Weapon', 'Helm', 'Pauldrons', 'Chestpiece', 'Pants', 'Gloves'];
  const slots = [
    ['Helm',1], ['Pauldrons',2], ['Chestpiece',3], ['Belt',0],
    ['Pants',4], ['Gloves',5], ['Weapon',0], ['Vambraces',0],
    ['Necklace',1], ['Earring I',2], ['Earring II',3], ['Ring I',4],
    ['Ring II',5], ['Bracelet',0], ['Sigil',0], ['Halidom',0]
  ].map(([name,from],id) => ({
    id, name, from, kind: name.replace(/ II?$/, ''),
    power: [6,7,14,15].includes(id), pair: id>=9 && id<=12 ? id+(id%2 ? 1:-1) : null,
    group: id<6 ? 'Armor' : id<8 ? 'Weapon' : id<14 ? 'Accessory' : 'Artifact'
  }));
  const grades = ['Common','Uncommon','Rare','Epic','Legendary','Relic','Ancient'];
  const series = ['','Bonds','Dimension','Honor','Destiny'];
  const items = {};
  function add(level,tier,grade,refine=0) {
    items[level] = {level,tier,grade,rarity:grades[grade],refine,series:series[tier]};
  }
  // English Part 2 replacement table, upper bound inclusive. Starter snapshots
  // 50 and 275 are not old -> new conversion breakpoints.
  const ranges = [];
  for (const [tier,levels] of [[1,[50,100,150,200,250]], [2,[600,700,800,900,1000]], [3,[1200,1300,1400,1500,1600]]]) {
    levels.forEach((level, grade) => {
      add(level,tier,grade);
      if(level!==50) ranges.push([level,level]);
    });
  }
  add(275,1,4,null);
  for(let grade=1;grade<=6;grade++){
    for(let refine=0;refine<=4;refine++){
      const level=1650+grade*25+refine*5;
      add(level,4,grade,refine);
      if(level<=1770) ranges.push([level,level]);
    }
  }
  add(1825,4,6,5);
  ranges.push([1775,1785],[1780,1790],[1785,1795],[1790,1800],[1795,1810],[1800,1815]);
  function convert(level) {
    if(!Number.isFinite(level) || level<=50 || level>1800) throw new RangeError('Use a regular Part 1 item level above 50 and up to 1800.');
    return ranges.find(([limit])=>level<=limit)[1];
  }
  function transfer(input) {
    if(input.length!==6) throw new RangeError('Enter all six item levels.');
    return slots.map(slot=>convert(input[slot.from]));
  }
  const mean = levels => levels.reduce((s,v)=>s+v,0)/levels.length;
  // The client displays 1818.125 as 1818.12.
  const format = value => (Math.floor(value*100)/100).toFixed(2);
  const scenarios = [
    {name:'Base character',short:'Base',level:50,pose:'starter'},
    {name:'Ark Booster',short:'Booster',level:275,pose:'starter'},
    {name:'Endgame transfer',short:'Transfer',pose:'avatar'}
  ];
  const stages = {
    212.5:{name:'Mixed'},275:{name:'Chapter 1'},900:{name:'Later',cp:'16.77'},
    1725:{name:'Finish',cp:'2,227.42'}
  };
  // Only transcribed examples, in the order physical def, magick def,
  // relevant main stat, vitality.
  const observations = {
    50:{Helm:[94,99,29,39],Pauldrons:[94,88,31,34],Chestpiece:[127,110,23,53],
      Belt:[99,110,25,39],Pants:[116,121,25,45],Gloves:[77,77,35,26],Weapon:[21],Vambraces:[20],
      Necklace:[57,62,33,40],Earring:[83,66,28,53],Ring:[105,116,23,50],Bracelet:[64,70,31,45],Sigil:[19],Halidom:[20]},
    150:{Helm:[153,162,78,97],Pauldrons:[153,144,83,84],Chestpiece:[208,180,62,130],
      Belt:[162,180,68,97],Pants:[190,199,68,110],Gloves:[126,126,93,65],Weapon:[56],Vambraces:[55],
      Necklace:[94,101,89,100],Earring:[135,108,77,130],Ring:[171,190,63,122],Bracelet:[104,115,83,110],Sigil:[52],Halidom:[54]},
    275:{Helm:[280,297,261,275],Pauldrons:[280,264,279,239],Chestpiece:[380,330,209,367],
      Belt:[297,330,227,275],Pants:[347,363,227,312],Gloves:[231,231,312,183],Weapon:[187],Vambraces:[183],
      Necklace:[171,185,297,283],Earring:[247,198,257,367],Ring:[314,347,212,345],Bracelet:[191,211,279,312],Sigil:[176],Halidom:[180]},
    900:{Necklace:[512,552,2649,1464],Bracelet:[572,631,2486,1616]},
    1500:{Weapon:[24309],Gloves:[2634,2634,40515,5266]},
    1700:{Weapon:[74623],Vambraces:[73174],Sigil:[70276],Halidom:[71725]},
    1800:{Halidom:[125448]},
    1810:{Halidom:[132661]},
    1725:{Helm:[6009,6363,119421,15987]},
    1815:{
      Helm:[7728,8183,197512,20967],Pauldrons:[7728,7274,211292,18171],
      Chestpiece:[10456,9092,158469,27956],Belt:[8183,9092,172249,20967],
      Pants:[9547,10002,172249,23763],Gloves:[6364,6364,236556,13978],
      Necklace:[4728,5091,225072,21526],Earring:[6819,5455,195216,27956],
      Ring:[8638,9547,160766,26279],Bracelet:[5273,5819,211292,23763],
      Vambraces:[139177],Sigil:[133665],Halidom:[136421]
    }
  };
  // Base stats follow one curve per level times a fixed percentage per slot,
  // rounded down. Fitted to 427 Korean tooltip values, all of which it returns
  // exactly. Shares: physical def, magick def, main stat,
  // vitality, or Weapon Power alone.
  const shares={
    Helm:[85,90,86,75],
    Pauldrons:[85,80,92,65],
    Chestpiece:[115,100,69,100],
    Belt:[90,100,75,75],
    Pants:[105,110,75,85],
    Gloves:[70,70,103,50],
    Necklace:[52,56,98,77],
    Earring:[75,60,85,100],
    Ring:[95,105,70,94],
    Bracelet:[58,64,92,85],
    Weapon:[103], Vambraces:[101], Halidom:[99], Sigil:[97]
  };
  // Level: Weapon Power, main stat, defense and vitality bases, then where they
  // come from. 0 read on screen, 1 partly read, 2 on the curve between readings.
  const curve={
    50:[20.4568,34.0946,110.7884,53.2191,0],
    100:[33.4168,55.6946,141.5982,83.602,0],
    150:[54.5873,90.9788,180.9762,130.0874,0],
    200:[89.1686,148.6144,231.3032,200.3825,2],
    250:[145.6574,242.7623,295.6255,305.0963,0],
    275:[182.1053,303.5089,330.5498,367.8511,0],
    900:[1621.8966,2703.161,986.4776,1901.915,0],
    1000:[2649.8741,4416.4569,1260.9221,2685.5979,2],
    1200:[5411.6613,9019.4354,1801.9425,4310.7558,2],
    1300:[8841.6369,14736.0616,2303.2547,5869.3108,0],
    1400:[14445.5723,24075.9538,2944.0352,7900.6914,0],
    1500:[23601.3413,39335.5689,3763.0845,10532.8204,0],
    1600:[38560.1417,64266.9028,4809.9984,13928.6909,0],
    1675:[63000.0,105000.0,6148.1705,18296.4932,0],
    1680:[64785.8435,107976.4058,6234.7018,18579.6048,2],
    1685:[66622.3098,111037.183,6322.4509,18866.7665,2],
    1690:[68510.8339,114184.7232,6411.4351,19158.0345,2],
    1695:[70452.8915,117421.4858,6501.6717,19453.466,2],
    1700:[72450.0,120750.0,6593.1783,19753.1188,1],
    1705:[74503.72,124172.8667,6685.9728,20057.0519,2],
    1710:[76615.6563,127692.7604,6780.0733,20365.3247,2],
    1715:[78787.459,131312.4316,6875.4982,20677.9978,2],
    1720:[81020.8252,135034.7086,6972.2661,20995.1324,2],
    1725:[83317.5,138862.5,7070.396,21316.7907,0],
    1730:[85679.278,142798.7967,7169.907,21643.0358,2],
    1735:[88108.0047,146846.6745,7270.8186,21973.9315,2],
    1740:[90605.5778,151009.2964,7373.1504,22309.5427,0],
    1745:[93173.949,155289.9149,7476.9225,22649.9352,2],
    1750:[95815.125,159691.875,7582.155,22995.1756,1],
    1755:[98531.1697,164218.6162,7688.8687,23345.3317,2],
    1760:[101324.2054,168873.6757,7797.0843,23700.4718,2],
    1765:[104196.4145,173660.6908,7906.8229,24060.6657,2],
    1770:[107150.0413,178583.4022,8018.1061,24425.9838,2],
    1775:[110187.3937,183645.6562,8130.9554,24796.4978,1],
    1780:[113310.8452,188851.4086,8245.3931,25172.28,2],
    1785:[116522.8362,194204.727,8361.4414,25553.4041,1],
    1790:[119825.8767,199709.7945,8479.123,25939.9447,1],
    1795:[123222.5475,205370.9125,8598.4608,26331.9774,1],
    1800:[126715.5028,211192.5047,8719.4783,26729.5791,0],
    1805:[130307.472,217179.1199,8842.199,27132.8274,2],
    1810:[134001.2617,223335.4361,8966.6469,27541.8014,0],
    1815:[137799.7582,229666.2636,9092.8464,27956.5809,0],
    1820:[141705.9296,236176.5494,9220.822,28377.2473,2],
    1825:[145722.8282,242871.3804,9350.5987,28803.8828,2]
  };
  function baseStats(kind,level){
    const row=curve[level],share=shares[kind];
    if(!row||!share)return null;
    const [power,main,defense,vitality,basis]=row;
    const bases=share.length===1?[power]:[defense,defense,main,vitality];
    return {values:share.map((p,i)=>Math.floor(p/100*bases[i]+1e-6)),basis,
      source:['KR tooltip value','KR curve · partly read','KR curve · between readings'][basis]};
  }
  function appearance(slot, item){
    if(item.level===50) return 1;
    if(item.level===275 || item.level===250) return 2;
    if(item.tier===1) return 1;
    if(item.tier===2 || item.tier===3) return 3;
    return item.grade===6 && slot.id>=8 ? 5 : 4;
  }
  const api = {sources,slots,items,convert,transfer,format,mean,scenarios,stages,observations,baseStats,appearance};
  if(typeof module !== 'undefined') module.exports = api;
  else global.Gear = api;
})(globalThis);
