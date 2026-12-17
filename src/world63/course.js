import { castle } from './castle.js'
import { groves, verges } from './groves.js'
import { crossings } from './crossings.js'
import { randomStream } from './model.js'
import { deck } from './panorama.js'
import { terrace } from './terrain.js'
import { planting } from './flora.js'
import { spring } from './landmarks.js'

// Shared landing elevations for the masonry, stairs and bridge ends.
export const plaza = 1.22, lookout = 2.53, turn = 2.76, walk = 3.86, court = 4.65

// Small platforms have a blunt base. The tall masses lose most of their
// width only towards the bottom, leaving broad faces for the light.
const profiles = {
  2: [1,.65],
  3: [1,.91,.45],
  4: [1,.96,.76,.355],
  5: [1,.986,.866,.619,.324],
  6: [1,.976,.902,.783,.56,.248],
  9: [1,.994,.958,.895,.785,.645,.491,.346,.169],
}

export function course(scene) {
  const flora = planting(scene,deck)
  const rng = randomStream(9324)
  let index = 30
  function island(y,corners,rows,step,path=[],radius=.42,vines=[],lean=0) {
    terrace(scene,flora,rng,deck,index++,{y,corners,step,profile:profiles[rows],path,radius,vines,lean})
  }
  function stone(x,z,h,w,d,rows,step) {
    island(h,[[x-w/2,z-1],[x+.053*w,z+d/2],[x+w/2,z+.043*d],[x-.045*w,z-d/2]],rows,step)
  }

  // The high branch runs from the coin garden down to the paired bridge
  // islands, then up through the airborne coin arc to the orange crossing.
  island(3.61,[[443,254],[484,275],[559,251],[519,236]],4,.332,[[474,258],[512,249],[549,253]],.31)
  stone(579,267,3.32,30,9,2,.184)
  stone(606,285,2.95,29,9,2,.191)
  stone(634,306,2.52,31,10,2,.209)
  island(1.97,[[509,366],[550,386],[620,365],[571,350]],5,.351,[[539,371],[577,361],[606,363]],.31,[[1.34,.63]])
  island(1.97,[[640,352],[687,369],[741,347],[700,332]],4,.361,[[646,353],[669,350],[692,350]],.34)
  stone(743,403,1.64,34,11,2,.242)
  stone(780,375,1.94,40,13,3,.194)
  stone(826,347,2.3,46,14,3,.226)
  stone(905,323,2.75,46,14,3,.241)
  stone(931,307,2.96,27,9,2,.17)
  island(walk,[[1034,276],[1082,292],[1145,281],[1080,265]],5,.369,
    [[1063,276],[1100,280],[1133,282]],.32,[[1.29,.77]])
  stone(1190,225,4.47,79,20,4,.379)

  // Lower chain from the checkpoint flag to the second spring.
  stone(711,453,1.63,55,16,3,.293)
  stone(792,525,.88,55,18,3,.325)
  stone(771,612,0,70,22,4,.287)
  island(0,[[832,579],[898,603],[945,581],[878,563]],6,.402,
    [[843,580],[879,578],[917,588]],.4,[[.79,.62]])
  island(plaza,[[815,434],[864,451],[919,433],[865,418]],5,.353,
    [[836,436],[875,430],[906,438]],.37,[[.55,.64]])
  stone(1037,397,2.23,66,18,3,.281)
  island(plaza,[[937,442],[977,462],[1021,446],[969,431]],4,.401)

  // The plaza projects forward over two smaller terraces. A second
  // route climbs past a projecting garden on the east edge.
  island(0,[[946,586],[994,611],[1042,593],[997,572]],4,.303,[[957,584],[983,591],[1013,581]],.42)
  const junction = [
    [[941,472],[1009,478],[1070,484],[1132,468],[1215,454]],
    [[1047,525],[1082,498],[1084,480],[1083,461]],
  ]
  island(plaza,[[913,478],[1055,532],[1237,470],[1115,426]],9,.438,
    junction,.865,[[.26,1.09],[.47,.56],[1.17,1.01]],.351)
  island(plaza-.018,[[962,478],[1164,519],[1269,462],[1100,436]],6,.491,
    junction,.865,[[1.28,.52]])
  island(plaza,[[1227,459],[1318,491],[1408,461],[1337,437]],6,.476,
    [[1231,458],[1267,459],[1305,466]],.342,[[1.09,.58],[1.68,.69]])
  island(lookout,[[1101,375],[1166,383],[1226,376],[1151,357]],4,.473,
    [[1174,381],[1160,374],[1135,374]],.343,[[.72,.96]])
  island(turn,[[1231,363],[1298,377],[1350,370],[1297,347]],5,.446,
    [[1256,378],[1290,374],[1283,361]],.369,[[1.27,.65]])

  // Crenellated keep and its long, dog-legged approach.
  island(walk,[[1176,321],[1221,334],[1289,307],[1249,297]],5,.405,[[1184,321],[1222,318],[1263,312]],.39)
  island(walk+.012,[[1220,307],[1285,318],[1410,292],[1359,269]],6,.441,
    [[1260,319],[1315,301],[1393,283]],.585,[[1.19,.99],[1.64,.46]])
  island(walk,[[1342,287],[1411,315],[1466,294],[1406,274]],5,.446,
    [[1357,290],[1394,286],[1413,287]],.46,[[1.09,1.23]])
  island(court,[[1260,203],[1509,270],[1662,214],[1430,165]],9,.451,
    [[1397,242],[1448,229],[1458,205]],.81,[[.14,.87],[.47,1.14],[1.21,1.75],[1.61,1.32],[1.88,.89]],.433)

  // The sides widen behind the turrets and project below the paving.
  island(court-.019,[[1528,189],[1599,221],[1653,201],[1606,172]],6,.422)
  island(court-.084,[[1346,224],[1397,245],[1463,245],[1405,218]],4,.423)

  // A tiny offshoot to the right of the plaza.
  stone(1240,582,.21,48,14,3,.231)
  stone(1188,609,-.074,44,14,3,.213)
  stone(1234,626,-.314,39,13,3,.201)
  stone(1275,645,-.58,39,12,3,.175)
  island(-.44,[[1297,630],[1375,652],[1432,625],[1366,608]],4,.402,
    [[1316,631],[1350,626],[1393,637]],.374)

  // Projecting shoulders link the side of each flight to its landing.
  island(.685,[[1031,540],[1063,556],[1094,542],[1060,528]],5,.378,[],.2,[[1.25,.719]])
  island(.894,[[962,508],[990,521],[1014,510],[987,499]],4,.338)
  island(2.394,[[1278,386],[1310,399],[1347,383],[1319,370]],5,.417,[],.2,[[.91,.75]])
  island(2.607,[[1201,376],[1234,392],[1269,373],[1234,363]],4,.394)
  island(walk+.002,[[1362,298],[1410,303],[1455,291],[1428,275]],4,.38)
  island(plaza-.033,[[1105,433],[1178,455],[1250,432],[1176,408]],5,.413)
  castle(scene,court)
  const heights = {plaza,lookout,turn,walk,court}
  groves(scene,heights)
  verges(flora,heights)
  crossings(scene,heights)
  spring(scene,deck(1078,482,plaza+.034),.985)
  flora.finish(false)
}
