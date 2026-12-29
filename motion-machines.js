(() => {
  'use strict';
  const {add,sub,mul,mix,unit,cross,dist,ik,phase,register} = window.FormMotion;
  const pair = fn => [-1,1].map(fn);
  const rad = Math.PI / 180;
  const cycle = t => phase(t,.045,.43) - phase(t,.53,.955);

  function seated(g, lean, support) {
    const up = [0,Math.cos(lean*rad),Math.sin(lean*rad)];
    const front = [0,-up[2],up[1]];
    const local = (y,z=0) => add([0,.53,0],add(mul(up,y),mul(front,z)));
    const hips = pair(s=>[s*.095,.53,0]);
    const ankles = pair(s=>[s*.211,.085,.487]);
    const knees = pair((s,i)=>ik(hips[i],ankles[i],[s*.19,0,1],.445,.43));
    const shoulders = pair(s=>add(local(.54),[s*.205,0,0]));
    const head = local(.77,.026);

    g.box([0,.39,.046],[.362,.076,.38],'pad');
    g.rod([0,.033,0],[0,.366,0],.046,'steel');
    g.rod([0,.233,0],[0,.263,0],.048,'accent');
    g.rod([0,.032,-.32],[0,.032,.365],.033,'steel');
    for (const z of [-.32,.365]) {
      g.rod([-.38,.032,z],[.38,.032,z],.033,'steel');
      for (const s of [-1,1]) g.box([s*.38,.033,z],[.09,.066,.095],'rubber');
    }
    if (support==='back') {
      g.box(local(.35,-.155),[.285,.605,.074],'pad',lean);
      g.rod([0,.038,-.32],local(.536,-.209),.026,'steel');
    } else if (support==='chest') {
      g.box(local(.365,.161),[.19,.292,.075],'pad',lean);
      g.rod([0,.038,.365],local(.365,.215),.028,'steel');
    } else {
      g.rod([0,.035,.365],[0,.658,.327],.027,'steel');
      g.rod([-.3,.658,.327],[.3,.658,.327],.017,'steel');
      for (const s of [-1,1]) g.rod([s*.054,.658,.327],[s*.283,.658,.327],.066,'pad');
    }
    return {hips,ankles,knees,shoulders,head};
  }

  // 由握把两端的位置确定运动平面和固定转轴，手掌与力臂共用同一条圆弧。
  function lever(g,start,end,u,s,kind) {
    const tangent = unit(sub(end,start));
    const outward = unit([0,Math.abs(tangent[2]),-Math.sign(tangent[2])*tangent[1]]);
    const axis = mul(cross(outward,tangent),Math.sign(tangent[2])*s);
    const depth = kind==='pull' ? .59 : .69;
    const half = dist(start,end)*.5;
    const angle = (2*u-1)*Math.atan2(half,depth);
    const radius = Math.hypot(depth,half);
    const center = sub(mix(start,end,.5),mul(outward,depth));
    const arm = mul(add(mul(outward,Math.cos(angle)),mul(tangent,Math.sin(angle))),radius);
    const hand = add(center,arm);
    const offset = mul(axis,.181);
    const pivot = add(center,offset);
    const socket = add(hand,offset);
    const base = [s*.38,.032,pivot[2]>.21 ? .365 : -.32];
    g.rod(base,pivot,.027,'steel');
    g.ball(pivot,.047,'pad');
    g.ball(add(pivot,mul(axis,.033)),.025,'accent');
    g.rod(pivot,socket,.021,'steel');
    if (kind==='pull') {
      const counter = sub(pivot,mul(arm,.49));
      g.rod(pivot,counter,.024,'steel');
      g.rod(counter,add(counter,mul(axis,.154)),.018,'steel');
      g.plate(add(counter,mul(axis,.081)),axis,.111,.039,'pad');
    }
    if (kind==='row') {
      const bottom = add(hand,[0,-.1,0]);
      g.rod(socket,bottom,.018,'steel');
      g.rod(bottom,add(hand,[0,.097,0]),.02,'rubber');
    } else {
      g.rod(socket,hand,.017,'steel');
      g.rod(sub(hand,mul(axis,.084)),add(hand,mul(axis,.088)),.019,'rubber');
    }
    g.ball(socket,.027,'accent');
    return hand;
  }

  // 握把端点以肩为原点，分开编排上斜、水平和下斜轨迹。
  function machine(id,kind,lean,yaw,start,end,pole,action) {
    const high = kind==='pull';
    register(id,{
      duration:4.05, yaw, pitch:high?8:10,
      center:[0,high?.85:.697,high?0:.14], height:high?2.12:1.775,
      stages:[[0,'准备'],[.045,action],[.43,'停留'],[.53,'控制还原']],
      pose(t,g) {
        const u = cycle(t);
        const body = seated(g,lean,high?'thigh':kind==='row'?'chest':'back');
        const hands = pair((s,i)=>{
          const at = ([x,y,z])=>add(body.shoulders[i],[s*x,y,z]);
          return lever(g,at(start),at(end),u,s,kind);
        });
        const elbows = pair((s,i)=>ik(body.shoulders[i],hands[i],[s*pole[0],pole[1],pole[2]],.31,.34));
        g.body({...body,hands,elbows});
      }
    });
  }
  machine('incline-machine-press','press',-13,56,
    [.21,-.042,.27],[-.04,.28,.575],[.87,-.52,-.46],'向前上推');
  machine('machine-chest-press','press',-5,56,
    [.209,-.12,.27],[-.04,-.028,.637],[.75,-.6,-.32],'水平推出');
  machine('decline-machine-press','press',-3,56,
    [.205,-.166,.27],[-.04,-.315,.55],[.72,-.78,-.32],'向前下推');
  machine('machine-row','row',6,122,
    [.015,-.13,.624],[.102,-.166,.166],[.25,-.76,-.84],'向后拉');
  machine('iso-lateral-pulldown','pull',-5,169,
    [.28,.533,.231],[.065,.005,.304],[.6,-1,-.64],'双肘下拉');

  register('pec-fly',{
    duration:4.4,yaw:23,pitch:21,center:[0,.775,.103],height:2.108,
    stages:[[0,'展开'],[.045,'弧线夹胸'],[.43,'停留'],[.53,'缓慢展开']],
    pose(t,g) {
      const body = seated(g,-3,'back');
      const angle = (13+89*cycle(t))*rad;
      const reach = .623;
      g.rod([0,.035,-.32],[0,1.558,-.32],.029,'steel');
      g.rod([0,1.558,-.32],[0,1.558,body.shoulders[0][2]],.024,'steel');
      g.rod([-.205,1.558,body.shoulders[0][2]],[.205,1.558,body.shoulders[0][2]],.024,'steel');
      const hands = pair((s,i)=>{
        const shoulder = body.shoulders[i];
        const hand = add(shoulder,[s*reach*Math.cos(angle),-.075,reach*Math.sin(angle)]);
        const axle = [shoulder[0],1.558,shoulder[2]];
        const post = [hand[0],1.558,hand[2]];
        g.ball(axle,.043,'pad');
        g.rod(axle,post,.02,'steel');
        g.ball(post,.029,'accent');
        g.rod(post,hand,.017,'steel');
        g.rod(add(hand,[0,-.108,0]),add(hand,[0,.108,0]),.02,'rubber');
        return hand;
      });
      const elbows = pair((s,i)=>ik(body.shoulders[i],hands[i],
        [s*Math.sin(angle),-.32,-Math.cos(angle)],.31,.34));
      g.body({...body,hands,elbows});
    }
  });
})();
