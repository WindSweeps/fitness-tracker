(() => {
  'use strict';

  const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const mul = (a,s) => [a[0]*s, a[1]*s, a[2]*s];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const dist = (a,b) => Math.hypot(...sub(a,b));
  const ease = t => (1-Math.cos(t*Math.PI))/2;
  const phase = (t,start,end) => ease(Math.max(0,Math.min(1,(t-start)/(end-start))));
  const ik = (a,b,pole,l,r) => {
    const d = dist(a,b), v = mul(sub(b,a),1/d);
    const n = unit(sub(pole,mul(v,dot(pole,v))));
    const along = Math.min(l,(l*l-r*r+d*d)/(2*d));
    return add(add(a,mul(v,along)),mul(n,Math.sqrt(Math.max(0,l*l-along*along))));
  };
  const demos = new Map();
  const register = (id, config) => demos.set(id,config);
  const get = id => demos.get(id);
  const rad = Math.PI/180;
  const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
  const pair = fn => [-1,1].map(fn);
  const middle = pts => mix(pts[0],pts[1],.5);
  const cycle = t => phase(t,.045,.45)-phase(t,.54,.96);

  // 吕式飞鸟沿体侧大圆弧上举，越过肩高时两手逐渐转向前方。
  register('lu-raise', {
    duration:4.6, yaw:9, pitch:3, center:[0,1.14,0], height:2.56,
    stages:[[0,'准备'],[.045,'侧举'],[.25,'举过头顶'],[.44,'停留'],[.54,'还原']],
    pose(t,g) {
      const u = cycle(t), angle = (7+171*u)*rad;
      const shoulders = pair(s=>[s*(.205-.012*u),1.48+.042*u,.012*u]);
      const limb = (p,s,a,d) => add(p,mul([s*Math.sin(a)*.986,-Math.cos(a),.167*Math.sin(a)],d));
      const elbows = pair((s,i)=>limb(shoulders[i],s,angle,.31));
      const hands = pair((s,i)=>limb(elbows[i],s,angle+.084,.34));
      hands.forEach((h,i)=>{
        const s = 2*i-1, turn = phase(u,.11,.86)*Math.PI*.5;
        g.plate(h,unit([s*Math.cos(turn)*Math.cos(angle),Math.cos(turn)*Math.sin(angle),Math.sin(turn)]),.106,.018,'pad');
      });
      g.body({...standing,shoulders,elbows,hands});
    }
  });

  const standing = {
    hips:pair(s=>[s*.095,.94,0]), shoulders:pair(s=>[s*.205,1.48,0]),
    knees:pair(s=>[s*.132,.503,.058]), ankles:pair(s=>[s*.162,.085,0]), head:[0,1.71,.023]
  };
  register('single-arm-triceps-pushdown', {
    duration:3.65, yaw:110, pitch:9, center:[0,1,.31], height:2.25,
    stages:[[0,'屈肘'],[.045,'下压'],[.44,'伸肘'],[.54,'还原']],
    pose(t,g) {
      const u = cycle(t), a = rad*(15-101*u);
      const shoulders=pair(s=>[s*.204,1.476,.062]);
      const elbow=[-.222,1.17,.083];
      const hand=add(elbow,[0,.34*Math.sin(a),.34*Math.cos(a)]);
      const pulley=[-.236,1.965,.735];
      g.rod([-.236,.03,.86],[-.236,1.966,.86],.026,'steel');
      g.rod([-.236,.03,.66],[-.236,.03,1.05],.03,'pad');
      g.rod([-.236,1.965,.86],pulley,.025,'steel');
      g.ball(pulley,.054,'pad');
      const hook=add(hand,mul(unit(sub(pulley,hand)),.105));
      g.rod(pulley,hook,.006,'cable');
      g.ball(hook,.024,'accent');
      for (const s of [-1,1]) {
        const end=add(hand,[s*.084,0,0]);
        g.rod(hook,end,.009,'steel');
        g.rod(hand,end,.017,'rubber');
      }
      g.body({...standing, shoulders, head:[0,1.704,.13], elbows:[elbow,[.26,1.174,.061]],
        hands:[hand,[.201,.86,.122]]});
    }
  });

  register('pallof-press', {
    duration:4.6, yaw:46, pitch:12, center:[.1,.94,.04], height:2.30,
    stages:[[0,'胸前握持'],[.045,'向前推'],[.44,'抗旋转'],[.54,'收回']],
    pose(t,g) {
      const u=cycle(t), anchor=[1.12,1.258,.06];
      const shoulders=pair(s=>[s*.20,1.427,0]);
      const hands=pair(s=>[s*.031,1.309,.234+.388*u]);
      const elbows=pair((s,i)=>ik(shoulders[i],hands[i],[s*.72,-1,-.42],.31,.34));
      g.rod([1.12,.036,.06],[1.12,1.83,.06],.034,'steel');
      g.rod([1.12,.027,-.18],[1.12,.027,.29],.03,'pad');
      g.ball(anchor,.055,'pad');
      const handle=middle(hands);
      g.rod(anchor,handle,.008,'accent');
      g.rod(add(handle,[0,-.088,0]),add(handle,[0,.088,0]),.017,'rubber');
      const hips=pair(s=>[s*.095,.892,-.04]), ankles=pair(s=>[s*.271,.085,0]);
      const knees=pair((s,i)=>ik(hips[i],ankles[i],[s*.32,0,1],.445,.43));
      g.body({hips,knees,ankles,shoulders,hands,elbows,head:[0,1.659,.03]});
    }
  });

  // 单腿支撑侧固定，躯干与悬空腿一起绕支撑髋旋转。
  register('hip-airplane', {
    duration:5.8,yaw:-148,pitch:12,center:[.065,.77,-.06],height:2.13,
    stages:[[0,'单腿支撑'],[.04,'转开骨盆'],[.39,'停留'],[.47,'向内转髋'],[.82,'回正']],
    pose(t,g) {
      const roll=rad*(52*phase(t,.04,.39)-77*phase(t,.47,.817)+25*phase(t,.836,.987));
      const up=[0,.295,.9555], across=[Math.cos(roll),Math.sin(roll)*up[2],-Math.sin(roll)*up[1]];
      const front=cross(across,up);
      const pivot=[0,.89,-.115];
      const local=(x,y,z)=>add(pivot,add(mul(across,x),add(mul(up,y),mul(front,z))));
      const hips=[pivot,local(.19,0,0)], ankles=[[0,.085,0],local(.21,-.847,.155)];
      const knees=[ik(pivot,ankles[0],Z,.445,.43),ik(hips[1],ankles[1],front,.445,.43)];
      const shoulders=pair(s=>local(.095+s*.205,.54,0));
      const elbows=pair(s=>local(.095+s*.513,.525,.018));
      const hands=pair(s=>local(.095+s*.85,.491,.041));
      g.body({hips,knees,ankles,shoulders,elbows,hands,head:local(.095,.766,.036),
        feet:[[0,.038,.168],add(ankles[1],mul(front,.175))]});
    }
  });

  window.FormMotion = {register,get,add,sub,mul,mix,unit,cross,dot,dist,ik,ease,phase};
})();
