// Pixel-art sprite maps, palettes and drawing helpers.
// Each map is a grid of characters; '.' is transparent, other characters index the palette.
const HUMAN=["....hhhh....","...hhhhhh...","...hsssss...","...sesses...","....ssss....","...bbbbbb...","..abbbbbba..","..abbbbbba..","..s.bbbb.s..","....bbbb....","....l..l....","....l..l....","....l..l....","...ff..ff..."];
const GOB=["............","............","g..gggg..g..","gggggggggg..","...geggeg...","....gmmg....","...cccccc...","..gccccccg..","..g.cccc.g..","....cccc....","....g..g....","....g..g....","...gg..gg...","............"];
const SHROOM=["............","...rrrrrr...","..rrwrrrwr..",".rrrrrrrrrr.",".rwrrrrrwrr.","rrrrrwrrrrrr","..tttttttt..","...tettet...","...tttttt...","...tmmmmt...","...tttttt...","..tt.tt.tt..","..t..tt..t..","............"];
const PAL={
 tank:{h:'#7a4a22',s:'#e2b48a',e:'#222',b:'#8f9bb0',a:'#5f6a80',l:'#4a5164',f:'#2a2a33'},
 rogue:{h:'#2b2b2b',s:'#d9a77c',e:'#222',b:'#3d3a32',a:'#2a2822',l:'#2a2822',f:'#141414'},
 mage:{h:'#e9e2ff',s:'#f0c9a8',e:'#222',b:'#4a5bd8',a:'#3443a8',l:'#3443a8',f:'#1d2266'},
 hunter:{h:'#a9652b',s:'#d9a77c',e:'#222',b:'#4f7a36',a:'#3a5c26',l:'#5a4127',f:'#2e2014'},
 healer:{h:'#f2d26b',s:'#f0c9a8',e:'#222',b:'#f2efe6',a:'#cfc8b4',l:'#cfc8b4',f:'#8a7a55'},
 gob:{g:'#6fae3c',e:'#ff3b3b',c:'#7a5230',m:'#2b1a10'},
 shroom:{r:'#c23b5a',w:'#f7e7d2',t:'#e8d3b0',e:'#2a0d14',m:'#7a3348'},
 ogre:{h:'#2a1d14',s:'#7f9a62',e:'#ff4a2a',b:'#6b4a2e',a:'#7f9a62',l:'#4a3220',f:'#2a1a10'}
};
function sprite(map,pal,x,y,px,flip,over){
  const w=map[0].length,h=map.length,ox=Math.round(x-w*px/2),oy=Math.round(y-h*px);
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){const ch=map[r][c];if(ch==='.')continue;
    cx.fillStyle=over||pal[ch]||'#f0f';const cc=flip?w-1-c:c;cx.fillRect(ox+cc*px,oy+r*px,px,px);}
  return {ox,oy,w:w*px,h:h*px};
}


function weapon(cls,ox,oy,x){
  const W={tank:()=>{cx.fillStyle='#b8862e';cx.fillRect(ox+19,oy+12,5,9);cx.fillStyle='#e0b850';cx.fillRect(ox+20,oy+13,3,7);cx.fillStyle='#ccd';cx.fillRect(ox+2,oy+6,2,12);},
   rogue:()=>{cx.fillStyle='#dde';cx.fillRect(ox+20,oy+14,5,1);cx.fillRect(ox+0,oy+14,4,1);},
   mage:()=>{cx.fillStyle='#7a5230';cx.fillRect(ox+21,oy+4,2,22);cx.fillStyle='#7fe0ff';cx.fillRect(ox+20,oy+2,4,4);},
   hunter:()=>{cx.strokeStyle='#8a5a2a';cx.lineWidth=1.5;cx.beginPath();cx.arc(ox+21,oy+15,7,-1.3,1.3);cx.stroke();},
   healer:()=>{cx.fillStyle='#c9a24a';cx.fillRect(ox+21,oy+3,2,24);cx.fillStyle='#5ee08a';cx.fillRect(ox+19,oy+1,6,5);}};
  W[cls]&&W[cls]();
}
