// Opmaak PDF (v68). Puur rekenwerk.
// v68: schaal voor blad 2. measure(z) = gebruikte hoogte (mm) bij schaal z; avail = beschikbare hoogte.
// Groter dan 1 alleen als het past; nooit meer dan 1,8 (anders staan de rijen te ver uit elkaar).
export function sheet2Scale(measure,avail,max=1.8){const h1=measure(1);if(!(h1>0)||h1>=avail)return 1;
  let z=Math.min(max,avail/h1);for(let k=0;k<12&&z>1;k++){if(measure(z)<=avail)return z;z=Math.max(1,z*0.96)}return 1}
