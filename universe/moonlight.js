// Decorative phase sampled once per Beijing date. No personal data or network.
export function moonlight(now=Date.now()){
  const date=Math.floor((now+28800000)/86400000);
  const cycles=(date-10962)/29.53059;
  const fraction=cycles-Math.floor(cycles);
  const angle=2*Math.PI*fraction;
  const label=['新月','娥眉月','上弦月','盈凸月','满月','亏凸月','下弦月','残月'][Math.round(fraction*8)%8];
  return {date,label,x:Math.sin(angle),z:-Math.cos(angle)};
}
