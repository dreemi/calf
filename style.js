// Everything that sets the look, in one place. Colours are linear RGB.
export const STYLE={
  title:'Calf',
  light:{ambient:[1.05,1.18,1.36],     // city glow, signs, ticker, rack lights (baked)
    screens:[3.0,3.9,4.3],             // tint and gain of the light the displays throw
    ceiling:[3.0,2.95,2.8],lamps:[9.0,5.4,2.5],candle:[3.6,1.75,.62],ticker:2.6,signs:.6,screenGain:2.2,glow:.9},
  haze:{col:[.006,.009,.011],k:.008},
  city:{glow:[.0105,.0095,.0110],high:[.0018,.0031,.0050],fog:.0019},
  sweep:{col:[.78,.88,1.],power:2.6,first:50,every:[80,150],length:15},
  post:{K:.30,bloom:.11,shadow:[.90,1.01,1.08],high:[1.05,1.,.94],sat:1.0,vig:.42,grain:.8,black:.0}
};
