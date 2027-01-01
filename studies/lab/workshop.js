import {T,pi,tau,put,mesh,mat,cyl} from './common.js'
const {sin,cos}=Math
const nickel=mat(0xb5b6b3,.92,.28),brass=mat(0xda9442,.89,.26),steel=mat(0x34383f,.86,.34),black=mat(0x090b10,.48,.41)
function group(parent,...p){return put(new T.Group(),...p,parent)}
function bead(r,m,x,y,z,parent){return mesh(new T.SphereGeometry(r,32,20),m,x,y,z,parent)}
function round(r,h,m,x,y,z,parent){const o=cyl(r,h,m,x,y,z,parent);o.rotation.x=pi/2;return o}
function circle(n,fun){for(let i=0;i<n;i++)fun(i*tau/n,i)}
function bolts(parent,r,z,count,size,m=nickel){
 circle(count,a=>{const o=mesh(new T.CylinderGeometry(size,size,.035,6),m,r*sin(a),r*cos(a),z,parent);o.rotation.x=pi/2})
}
export {nickel,brass,steel,black,group,bead,round,circle,bolts}
