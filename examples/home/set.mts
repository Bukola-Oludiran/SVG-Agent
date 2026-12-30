import {airPaint,horizon,haze} from './horizon.mts'
import {townPaint,quays,view} from './quays.mts'
import {arcade,cables,railing,railPaint,chimes} from './rail.mts'
import {group,alpha} from './pen.mts'
export function scenery(camera=view){
 const sky=horizon()
 const mist=group('haze',haze(991,637,1063,568,'cloud-silk',.9)+haze(971,724,827,569,'pale',.68)+haze(636,704,1053,344,'wash',.4)+haze(1734,621,682,578,'violet-air',.43))
 const plates=sky+group('city',quays(camera)+cables()+mist)+chimes()+group('veranda',railing()+arcade())
 return {paints:airPaint+townPaint+railPaint,plates,shine:''}
}
