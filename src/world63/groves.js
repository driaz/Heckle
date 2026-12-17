import { repeat } from './batch.js'
import { bush, fir, railFence, trunkCollider } from './garden.js'
import { coin, blocks } from './landmarks.js'
import { V, randomStream } from './model.js'
import { deck } from './panorama.js'

export function groves(scene, {plaza,walk,court,lookout}) {
  const pine = g => fir(g,V(0,0,0),1,randomStream(4702),true)
  const shrub = g => bush(g,V(0,0,0),1,randomStream(56))
  const pines = [
    [deck(464,259,3.61),.32,.6],
    [deck(689,340,1.97),.524,2.5],
    [deck(967,436,plaza),.625,.5],
    [deck(1068,270,walk),.286,1.8],
    [deck(1366,453,plaza),.564,.04],
    [deck(1296,206,court),.69,.85],
    [deck(1624,192,court),.653,2.17],
  ]
  repeat(scene,pine,pines)
  for (const [position, scale] of pines) trunkCollider(scene,position,scale)
  repeat(scene,shrub,[
    [deck(532,366,1.97),.398,1.32],
    [deck(1100,443,plaza),.38,.54],
    [deck(1272,452,plaza),.49,1.52],
    [deck(1320,626,-.44),.46,.19],
    [deck(1338,211,court),.448,1.68],
    [deck(1578,226,court),.542,-.35],
  ])
  const fence = (height,scale,...points) =>
    railFence(scene,points.map(([x,y]) => deck(x,y,height)),scale)
  fence(3.61,.53,[488,252],[523,246],[542,248])
  fence(1.97,.64,[562,360],[592,359])
  fence(0,.663,[861,574],[876,570],[891,568])
  fence(plaza,.58,[859,429],[883,425],[903,429])
  fence(plaza,.626,[964,468],[981,461],[1001,456],[1016,453])
  fence(lookout,.573,[1119,374],[1154,368])
  fence(lookout,.564,[1182,371],[1211,377])
  fence(plaza,.732,[1297,483],[1334,477],[1363,467])
  fence(-.44,.591,[1388,644],[1414,629])
  fence(walk,.504,[1121,281],[1137,282])
  fence(walk,.608,[1251,302],[1285,291])
  fence(walk,.583,[1321,285],[1346,279])
  fence(court,.665,[1505,252],[1529,245],[1545,239])
  fence(court,.574,[1623,215],[1637,201])

  // The coin positions follow the jump arcs. Each row is anchored to
  // a specific elevation independently of the angle of its gold relief.
  const coins = []
  const token = (x,y,h,r=.219,yaw=-.78) => coins.push([deck(x,y,h),r,yaw])
  for (const x of [488,506,525]) token(x,221+.004*(x-502)**2,4.48,.247,-.965)
  for (const [x,y] of [[699,434],[713,428],[728,434]]) token(x,y,1.63+(453-y)/35,.227,-.77)
  for (const [x,y,h] of [[835,314,3.16],[852,298,3.48],[872,288,3.74],[893,285,3.79],[911,293,3.58]]) {
    token(x,y,h,.232,-.94+(x-835)*.003)
  }
  token(757,591,.59,.28,-.89)
  token(800,497,1.66,.253,-1.16)
  token(793,503,1.52,.267,-.8)
  token(1025,375,2.87,.273,-.8)
  token(1049,372,2.92,.267,-.75)
  token(1089,256,4.46,.212,-.96)
  token(1104,257,4.48,.206,-.88)
  for (const x of [1177,1192,1206]) token(x,206+.005*(x-1192)**2,4.97,.2,-.846)
  token(1240,559,.848,.262,-.84)
  for (const x of [1347,1370,1392]) token(x,594+.14*(x-1369),.476,.296,-.87)
  repeat(scene,g=>coin(g,V(0,0,0),1,0,true),coins)
  blocks(scene,deck(965,289,3.52),.629)
}

// Groups of flowers mark the edges of the walks. Leave most of the
// intervening grass quiet enough to see the turn of the dirt path.
export function verges(flora, {plaza,lookout,turn,walk,court}) {
  const rng = randomStream(1141)
  const white = 0xfffbeb, blue = 0x22cef4, yellow = 0xffba20, pink = 0xff9789
  function bed(height,x,y,size,color,flowers) {
    const p = deck(x,y,height+.016)
    flora.tuft(p,size*1.24,10)
    for (let j=0;j<flowers;j++) {
      const root = p.clone().add(V(rng(-.144,.144),0,rng(-.117,.117)))
      const h = size*rng(.76,1.322)
      flora.flower(root,rng(.091,.154),j===0 ? color : j===1 ? white : yellow,h)
      flora.tuft(root,h*.48,4)
    }
  }
  for (const [height,points] of [
    [3.61,[[480,263],[532,252],[498,248]]],
    [1.97,[[550,372],[589,370],[672,356],[717,346],[698,338]]],
    [2.3,[[827,347]]], [1.63,[[707,451]]], [.88,[[807,523]]],
    [0,[[753,615],[871,584],[907,588],[916,580],[1023,594]]],
    [plaza,[[833,434],[847,441],[899,432],[949,446],[989,444],
      [959,485],[980,490],[1015,504],[1079,519],[1129,502],[1153,505],[1199,496],
      [1114,453],[1171,452],[1199,458],[1266,460],[1312,476],[1381,459],[1342,453]]],
    [lookout,[[1139,374],[1153,380],[1201,376]]],
    [turn,[[1315,364],[1336,371]]],
    [walk,[[1049,277],[1075,285],[1101,272],[1204,323],[1233,317],[1295,307],
      [1344,299],[1371,283],[1416,300],[1448,293]]],
    [4.47,[[1169,224],[1210,226]]],
    [court,[[1278,204],[1316,212],[1348,221],[1378,215],[1484,249],[1512,231],
      [1541,247],[1569,234],[1598,213],[1622,202],[1644,214]]],
    [-.44,[[1333,634],[1358,639],[1405,625]]],
  ]) {
    for (const [i,[x,y]] of points.entries()) {
      bed(height,x,y,rng(.152,.318),i%3===0 ? yellow : white,i%3 ? 0 : 2)
    }
  }
  for (const [h,x,y,size,tint,count] of [
    [1.97,542,366,.302,pink,2],[1.97,684,359,.234,blue,3],[1.97,721,344,.259,yellow,2],
    [2.3,827,347,.317,yellow,1],[.88,813,524,.362,pink,1],
    [0,893,590,.223,white,3],[0,1024,595,.217,yellow,3],
    [plaza,834,433,.292,blue,2],[plaza,962,483,.263,blue,3],
    [plaza,1083,519,.351,yellow,3],[plaza,1201,494,.343,blue,3],[plaza,1327,475,.218,white,2],
    [plaza,1386,458,.272,yellow,3],[lookout,1128,376,.229,white,2],
    [turn,1328,366,.239,yellow,3],[walk,1047,277,.282,white,2],
    [walk,1232,315,.303,yellow,2],[walk,1413,299,.307,blue,3],
    [plaza,1203,488,.313,blue,4],[plaza,1156,502,.263,white,3],
    [plaza,1116,447,.367,yellow,3],[plaza,987,488,.262,white,2],
    [court,1322,214,.292,white,2],[court,1511,247,.218,yellow,2],[court,1555,232,.283,blue,2],
    [court,1609,222,.251,white,3],[-.44,1343,629,.205,pink,2],
  ]) bed(h,x,y,size,tint,count)
}
