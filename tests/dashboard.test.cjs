const test = require("node:test");
const assert = require("node:assert/strict");
global.HTMLElement=class {};
global.customElements={get:()=>undefined,define:()=>{}};
global.window={};
const {candidates,related,group,available,feature,DenonAvrDashboard}=require("../denon-avr-dashboard.js");
const state=(entity_id, friendly_name, state="on", attrs={})=>({entity_id,state,attributes:{friendly_name,...attrs}});
const states=Object.fromEntries([
 state("media_player.receiver","Wohnzimmer"),
 state("media_player.stream","HEOS Streaming"),
 state("media_player.other","Fernseher"),
 state("select.audio","Audio restorer","Off"),
 state("number.center","Center Volume","0"),
 state("switch.hidden","Dynamic EQ"),
 state("button.refresh","Audyssey aktualisieren","unknown"),
 state("number.other","Anderes Gerät","1"),
].map(x=>[x.entity_id,x]));
const entities=Object.keys(states).map(id=>({entity_id:id,device_id:id.includes("other")?"other":"avr",platform:id.startsWith("media_player.")&&id==="media_player.receiver"?"denonavr":"other",disabled_by:id==="switch.hidden"?"user":null}));
const devices=[{id:"avr",manufacturer:"Denon",model:"AVR-S660H"},{id:"other",manufacturer:"Other"}];
test("manufacturer and registry platform identify renamed receiver; main precedes HEOS",()=>assert.deepEqual(candidates(states,entities,devices).map(x=>x.entity_id),["media_player.receiver","media_player.stream"]));
test("only same device, enabled existing state, explicit extras allowed; exclusion honored",()=>{
 assert.deepEqual(related(states,entities,"media_player.receiver",["number.other","sensor.missing"],["select.audio"]).map(x=>x.entity_id),["media_player.stream","number.center","button.refresh","number.other"]);
});
test("no registry: never guesses unrelated entities by prefix",()=>assert.deepEqual(related(states,[],"media_player.receiver"),[]));
test("groups representative settings",()=>{
 assert.equal(group(states["number.center"]),"speaker");
 assert.equal(group(states["select.audio"]),"sound");
 assert.equal(group(states["button.refresh"]),"sound");
 assert.equal(group(states["media_player.stream"]),"stream");
 assert.equal(group(state("number.sleep_timer","Sleep timer")),"system");
});
test("unavailable values, button unknown state, feature flags",()=>{
 assert.equal(available(state("number.x","X","unknown")),false);
 assert.equal(available(states["button.refresh"]),true);
 assert.equal(available(state("button.x","X","unavailable")),false);
 assert.equal(feature(state("media_player.x","X","on",{supported_features:128+4}),4),true);
 assert.equal(feature(state("media_player.x","X","on",{supported_features:128+4}),8),false);
});
test("service call uses existing entity only; unavailable and unsupported service blocked",async()=>{
 const calls=[];const card=Object.create(DenonAvrDashboard.prototype);
 card._hass={states,services:{number:{set_value:{}},button:{press:{}}},callService:async(...a)=>calls.push(a)};
 card.render=()=>{};
 await card.call("number.center","set_value",{value:2});
 await card.call("button.refresh","press");
 await card.call("number.nonexistent","set_value",{value:3});
 await card.call("number.center","fake");
 assert.deepEqual(calls,[["number","set_value",{value:2,entity_id:"number.center"}],["button","press",{entity_id:"button.refresh"}]]);
 assert.match(card._error,/Dienst nicht verfügbar/);
});
