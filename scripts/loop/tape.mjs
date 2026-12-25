// The whole sound of the game on one tape. The game keeps two audio contexts (the player's hands and the place); each gets its own tap, the taps meet in a third.
/** for context.addInitScript */
export const taps=()=>{const con=AudioNode.prototype.connect,T=window.__taps=new Map;AudioNode.prototype.connect=function(n,...a){const c=this.context;if(n===c.destination&&c instanceof AudioContext&&c!==window.__mix){let r=T.get(c);if(!r)T.set(c,r=c.createMediaStreamDestination());con.call(this,r)}return con.call(this,n,...a)};
  /** the mixed stream; call when the game's sound has started */
  window.__sound=()=>{const m=window.__mix??=new AudioContext,out=window.__out??=m.createMediaStreamDestination(),had=window.__had??=new Set;for(const [c,r] of T)if(!had.has(c)){had.add(c);con.call(m.createMediaStreamSource(r.stream),out)}return{stream:out.stream,contexts:T.size}}};
