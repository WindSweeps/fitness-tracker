(() => {
  'use strict';
  const {add, mix, ik, phase, register, unit, sub, mul, cross} = window.FormMotion;
  const pair = fn => [-1,1].map(fn);
  const rad = Math.PI / 180;
  const clean = .295, snatch = .558, standard = .232;
  const middle = (a,b,t) => a+(b-a)*t;

  // 由肩带、握距和杠铃前后位置确定手臂完全伸直时的垂直距离。
  function reach(grip, dz) {
    return Math.sqrt(.65**2-(grip-.205)**2-dz**2);
  }

  function stance(y,z,lean,width=.145,heel=0) {
    const angle = lean*rad;
    const shoulder = [0,y+.54*Math.cos(angle),z+.54*Math.sin(angle)];
    const neck = (.73*lean+5)*rad;
    const hips = pair(s=>[s*.095,y,z]);
    const ankles = pair(s=>[s*width,.085+heel,heel*.35]);
    return {
      shoulder, hips, ankles,
      knees:pair((s,i)=>ik(hips[i],ankles[i],[s*(width+.10),0,1],.445,.43)),
      shoulders:pair(s=>add(shoulder,[s*.205,0,0])),
      head:add(shoulder,[0,.23*Math.cos(neck),.23*Math.sin(neck)])
    };
  }

  function show(g,body,grip,bar,pole,fold=0) {
    const hands = pair(s=>add(bar,[s*grip,0,0]));
    // 高翻接杠时手腕后伸，横杠移到指尖，肘部到杠铃的直线距离缩短。
    const elbows = pair((s,i)=>ik(body.shoulders[i],hands[i],[s*pole[0],pole[1],pole[2]],.31,.34-.092*fold));
    g.body({...body,elbows,hands});
    g.bar(bar,grip);
  }

  function hanging(body,grip,z) {
    return [0,body.shoulder[1]-reach(grip,z-body.shoulder[2]),z];
  }

  function overhead(body) {
    return [0,body.shoulder[1]+reach(snatch,.036-body.shoulder[2]),.036];
  }

  register('pendlay-row',{
    duration:3.75,yaw:55,pitch:10,center:[0,.62,.052],height:1.72,
    stages:[[0,'地面停稳'],[.10,'向后拉肘'],[.39,'拉至上腹'],[.50,'放回地面'],[.88,'地面停稳']],
    pose(t,g) {
      const u=phase(t,.10,.39)-phase(t,.50,.88);
      const y=.225+reach(clean,0)-.54*Math.cos(84*rad);
      const body=stance(y,-.381,84-7*u);
      const start=[0,.225,-.381+.54*Math.sin(84*rad)];
      const bar=[0,middle(start[1],body.shoulder[1]-.164,u),middle(start[2],.022,u*u)];
      show(g,body,clean,bar,[.44,.8,-1]);
    }
  });

  // 第一阶段保持躯干角度，杠铃过膝后再伸髋。传统硬拉的起始髋位更高。
  function pull(u,grip) {
    const lean=grip===standard?69:grip===snatch?56:54;
    const startZ=grip===standard?.173:.145;
    const startY=.225+reach(grip,.136-startZ)-.54*Math.cos(lean*rad);
    const stand=phase(u,.475,1);
    const extend=phase(u,.50,1);
    const back=grip===standard?-.315:grip===snatch?-.383:-.354;
    const hipZ=middle(startZ-.54*Math.sin(lean*rad),back,phase(u,0,.46));
    const y=middle(startY,.954,u);
    const body=stance(y,middle(hipZ,0,stand),lean*(1-extend));
    // 膝关节后移给杠铃让位，沿胫骨和大腿前缘留出杠杆半径。
    const knee=body.knees[0], hip=body.hips[0];
    let z=middle(.136,.113,u);
    for (let i=0;i<2;i++) {
      const h=hanging(body,grip,z)[1];
      const shin=Math.min(1,(h-.085)/(knee[1]-.085));
      const thigh=Math.max(0,Math.min(1,(h-knee[1])/(hip[1]-knee[1])));
      const clearance=middle(.086,.122,phase(thigh,0,.44));
      z=Math.max(z,middle(shin*knee[2],hip[2],thigh)+clearance);
    }
    return {body,bar:hanging(body,grip,z)};
  }

  for (const [id,grip] of [['conventional-deadlift',standard],['clean-deadlift',clean]]) {
    register(id,{
      duration:4.35,yaw:57,pitch:6,center:[0,.92,.018],height:2.22,
      stages:[[0,'准备'],[.06,'蹬地起拉'],[.26,'过膝伸髋'],[.46,'站直'],[.55,'屈髋回放'],[.94,'地面停稳']],
      pose(t,g) {
        const u=phase(t,.06,.46)-phase(t,.55,.94);
        const {body,bar}=pull(u,grip);
        show(g,body,grip,bar,[.4,0,-1]);
      }
    });
  }

  // 上拉、翻肘和接杠共用站姿，握距决定杠铃最后停在肩前或头顶。
  function receive(g,t,grip) {
    const wide=grip===snatch;
    const rise=phase(t,.04,.36), lower=phase(t,.82,.968);
    if (t<=.36 || t>=.82) {
      const {body,bar}=pull(rise-lower,grip);
      show(g,body,grip,bar,[.4,0,-1]);
      return;
    }
    const spring=phase(t,.36,.397)-phase(t,.397,.448);
    const catchDepth=phase(t,.394,.50)-phase(t,.55,.665);
    const width=phase(t,.40,.453)-phase(t,.718,.812);
    const body=stance(.954+.046*spring-.242*catchDepth,
      .025*spring-.118*catchDepth,16*catchDepth-8*spring,.145+.054*width,.047*spring);
    const low=hanging(body,grip,pull(1,grip).bar[2]+.033*spring);
    const rack=wide?overhead(body):add(body.shoulder,[0,.059,.078]);
    const travel=phase(t,.366,.484)-phase(t,.71,.82);
    const turnover=phase(travel,.36,.984);
    const bar=mix(low,rack,travel);
    bar[2]+=(wide?.236:.115)*Math.sin(Math.PI*travel);
    let pole=mix([.85,.79,-.64],[.58,-.55,-.91],turnover);
    if (!wide) {
      // 高翻过程中肘部绕肩手连线连续转动，避开胸廓。
      const d=unit(sub(add(bar,[grip,0,0]),body.shoulders[1]));
      const n=unit(cross(d,[1,0,0])), out=cross(n,d);
      const a=-.45+.50*phase(travel,.06,.46)-2.10*phase(travel,.44,.91);
      pole=add(mul(n,Math.sin(a)),mul(out,Math.cos(a)));
    }
    show(g,body,grip,bar,pole,wide?0:turnover);
  }

  for (const [id,grip] of [['power-clean',clean],['power-snatch',snatch]]) {
    const wide=grip===snatch;
    register(id,{
      duration:5.25,yaw:wide?43:54,pitch:5,center:[0,wide?1.09:.925,.045],height:wide?2.67:2.26,
      stages:[[0,'准备'],[.04,'蹬地起拉'],[.26,'加速伸髋'],[.395,wide?'下潜撑杠':'下潜翻肘'],
        [.48,wide?'头顶接杠':'肩前接杠'],[.55,'站直'],[.71,'还原']],
      pose(t,g) {receive(g,t,grip);}
    });
  }

  function squat(depth,width=.204,heel=0) {
    return stance(.945-.57*depth+heel,-.02-.155*depth,6+22*depth,width,heel);
  }

  register('overhead-squat',{
    duration:4.85,yaw:50,pitch:5,center:[0,1.09,0],height:2.67,
    stages:[[0,'头顶支撑'],[.07,'下蹲'],[.455,'蹲底停稳'],[.56,'起身'],[.93,'站稳']],
    pose(t,g) {
      const body=squat(phase(t,.07,.455)-phase(t,.56,.93));
      show(g,body,snatch,overhead(body),[.45,-1,-.5]);
    }
  });

  register('snatch-balance',{
    duration:5.15,yaw:49,pitch:5,center:[0,1.09,0],height:2.67,
    stages:[[0,'颈后宽握'],[.055,'屈膝预蹲'],[.18,'蹬伸'],[.25,'下潜撑杠'],
      [.40,'蹲底接稳'],[.49,'起身'],[.83,'颈后还原']],
    pose(t,g) {
      const dip=phase(t,.055,.18)-phase(t,.18,.25);
      const jump=phase(t,.20,.25)-phase(t,.25,.32);
      const depth=phase(t,.25,.407)-phase(t,.49,.765);
      const width=.145+.059*(phase(t,.247,.302)-phase(t,.875,.974));
      const body=squat(depth+.155*dip,width,.033*jump);
      const neck=add(body.shoulder,[0,.027,-.104]);
      const lock=phase(t,.25,.392)-phase(t,.83,.97);
      const bar=mix(neck,overhead(body),lock);
      bar[2]-=.131*Math.sin(Math.PI*lock);
      show(g,body,snatch,bar,[.51,-1,-.39]);
    }
  });
})();
