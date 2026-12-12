import {expect,it} from 'vitest';
import {resolvePluralWorkers,applyCorrections} from '../server/correction-reducer.ts';
// Fresh development families. These exercise typed entity/reducer contracts;
// no injected plan or reference result counts as natural-language interpretation.
const families=[
 {family:'short-latin',ref:'Li',names:['Li Wen','Li Chen','Ng Tao']},
 {family:'bengali-marks',ref:'রবি',names:['রবি দাস','রবি সেন','মীরা পাল']},
 {family:'hindi-marks',ref:'मीरा',names:['मीरा देव','मीरा पाल','रवि दास']},
 {family:'tamil-marks',ref:'கவி',names:['கவி ராஜ்','கவி ராம்','மீரா தேவி']},
 {family:'unicode-normalization',ref:'José',names:['Jose\u0301 Vale','José Ruiz','Lena Noor']},
];
for(const fixture of families)for(const version of ['bare','uppercase','punctuated'])it(`${fixture.family}: ${version} entity references retain the same authorized people`,()=>{
 const workers=fixture.names.map((display_name,index)=>({user_id:String(index),display_name,trade:'Fixture trade'}));
 const ref=version==='uppercase'?fixture.ref.toLocaleUpperCase():version==='punctuated'?'('+fixture.ref+')':fixture.ref;
 expect(resolvePluralWorkers(ref,[...workers,{...workers[0],site_id:'another-site'}]).map(worker=>worker.user_id).sort()).toEqual(['0','1']);
});
it('reference matching cannot broaden a partial name into unrelated authorized people',()=>{expect(resolvePluralWorkers('Mir',[{user_id:'a',display_name:'Mira Vale',trade:'Carpenter'}])).toEqual([]);});
for(const order of [[0,1,2],[2,0,1],[1,2,0]])it('correction sequence controls final values independently of wire array order '+order.join('-'),()=>{
 const patches=[{field:'quantity',newValue:14,sequence:1,mode:'replace'},{field:'location',newValue:'Fixture Bay',sequence:2,mode:'replace'},{field:'quantity',newValue:27,sequence:3,mode:'replace'}] as const;
 expect(applyCorrections({material:'bricks',quantity:5,location:'Fixture Ridge'},order.map(index=>patches[index])).slots).toEqual({material:'bricks',quantity:27,location:'Fixture Bay'});
});
