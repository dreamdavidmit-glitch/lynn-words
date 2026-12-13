import * as T from '../vendor/three/three.module.min.js';
import {put,group,paint,glow,instance,tau} from './forms.js';

// A spun central spindle and two segmented habitation decks. Window strips
// and radiators share their geometry across the six docking sectors.
export function haven(g,accent){
  const shell=paint('#ded2cc',.66,.26),brass=paint('#bd8756',.51,.4);
  const shade=paint('#322e47',.68,.3),port=paint(accent,.62,.23);
  const court=group(g);court.rotation.x=.34;
  function spin(profile,material,start=0,size=tau,segments=64){
    const points=profile.map(p=>new T.Vector2(...p));
    const body=new T.LatheGeometry(points,segments,start,size);
    return put(court,body,material);
  }
  spin([[0,-.61],[.085,-.605],[.118,-.51],[.121,-.34],[.24,-.23],[.267,-.15],[.267,.18],[.228,.27],[.174,.29],[.162,.39],[.089,.48],[0,.493]],shell);
  spin([[.09,.47],[.08,.5],[.024,.56],[.011,.79],[0,.83]],brass);
  spin([[.17,-.39],[.187,-.32],[.18,-.299],[.104,-.29]],shade);
  spin([[.234,.247],[.226,.29],[.162,.303]],port);
  const panes=[],ribs=[],struts=[];
  for(const [r,y,k] of [[.863,.052,1],[.674,-.132,.59]]){
    const p=(x,h)=>[r+x*k,y+h*k];
    spin([p(-.091,-.068),p(.076,-.068),p(.108,-.041),p(.103,.054),p(-.094,.056),p(-.091,-.068)],shade);
    spin([p(.084,-.061),p(.11,-.052),p(.111,-.038)],brass);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      spin([p(.098,.023),p(.11,.031),p(.095,.082),p(.074,.092),p(-.083,.092),p(-.107,.05),p(-.107,.013)],i%3?shell:port,a+.017,tau/12-.034,9);
      ribs.push([r*Math.sin(a),y,r*Math.cos(a),.026,.182*k,.239*k,a]);
      if(i%2===0)struts.push([r*.5*Math.sin(a),y,r*.5*Math.cos(a),.067,.061,r-.104,a]);
      for(let j=0;j<6;j++){
        const q=a+.061+j*.079,d=r+.109*k;
        panes.push([d*Math.sin(q),y-.004,d*Math.cos(q),.044*k,.022*k,.012,q]);
      }
    }
  }
  const geo=new T.BoxGeometry();
  instance(court,geo,glow('#ffd699',1.35),panes);
  instance(court,geo,brass,ribs);
  instance(court,geo,shell,struts);
}
