console.log("External script.js is connected!");
let editingId = null;
function records() { const data = JSON.parse(window.vapStorage.getItem("vapPatients") || "[]"); if (!Array.isArray(data)) throw new Error("Invalid saved records"); return data; }
function currentRecord() { return records().find(p => p.patientId === window.vapStorage.getItem("currentPatientId")); }

const workflowPages = ['patient','assessment','diagnostics','pathway','treatment','evaluation'];
const workflowLabels = ['Patient Profile','Nursing Assessment','Diagnostic Results Review','Nursing Care Prioritization','Nursing Interventions','Evaluation'];
const stage = workflowPages.indexOf(location.pathname.split('/').pop().replace('.html',''));
function nextStage(p) {
 if (!p) return 0;
 if (!p.assessment?.dateRecorded) return 1;
 if (!p.diagnostics?.dateRecorded) return 2;
 if (!p.priorities?.dateRecorded) return 3;
 if (!p.management?.dateRecorded) return 4;
 if (!p.evaluation?.dateRecorded) return 5;
 return 6;
}
function goStage(i) { location.assign(workflowUrl(i === 6 ? 0 : i)); }
function workflowUrl(i) { return (document.body.dataset.root || './')+'pages/'+workflowPages[i]+'.html'; }
function showWorkflowWarning(target, direct=false) {
 const next=nextStage(currentRecord());
 if(target<=next) return;
 const existing=document.getElementById('workflowWarning'); if(existing) return;
 const dialog=document.createElement('dialog'); dialog.id='workflowWarning'; dialog.className='workflow-warning'; dialog.setAttribute('aria-labelledby','workflowWarningTitle');
 const make=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 const mark=make('div','!','warning-mark');mark.setAttribute('aria-hidden','true');
 const heading=make('h2','Incomplete Clinical Workflow');heading.id='workflowWarningTitle';
 const shared=currentRecord() && currentRecord().ownerId!==window.vapUserId;
 const message=make('p',shared?'This shared case is read-only. Its creator must complete the missing stage before you can access '+workflowLabels[target]+'.':'Complete the required clinical information before accessing '+workflowLabels[target]+'.');
 const required=make('div','','warning-required');required.append(make('small','REQUIRED NEXT STEP'),make('strong','Step '+(next+1)+' — '+workflowLabels[next]));
 const actions=make('div','','warning-actions');const proceed=make('button',shared?'Return to Patient Records':'Continue to '+workflowLabels[next]);proceed.type='button';proceed.onclick=()=>location.assign(workflowUrl(shared?0:next));
 const cancel=make('button',direct?'Return to Dashboard':'Cancel','warning-cancel');cancel.type='button';cancel.onclick=()=>{if(direct)location.assign((document.body.dataset.root||'./')+'index.html');else dialog.close();};
 actions.append(proceed,cancel);dialog.append(mark,heading,message,required,actions);document.body.append(dialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel.click();});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();cancel.focus();
}
function enforceSequence() {
 const next=nextStage(currentRecord());
 if(stage>next){const main=document.querySelector('main.content');if(main){main.hidden=true;main.style.display='none';}showWorkflowWarning(stage,true);return false;}
 return true;
}
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href]');if(!link)return;
 const url=new URL(link.href,location.href);if(url.origin!==location.origin)return;
 const target=workflowPages.indexOf(url.pathname.split('/').pop().replace('.html',''));
 if(target>nextStage(currentRecord())){event.preventDefault();showWorkflowWarning(target);}
});
if (stage>=0 && !enforceSequence()) { /* Block initialization of inaccessible clinical forms. */ }
else {
function advance(){goStage(nextStage(currentRecord()));}
// PATIENT INFORMATION STORAGE
// =================================

const patientForm = document.getElementById("patientForm");

if (patientForm) {

    patientForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        try {

        // Get patient information
        const patient = {
            patientId: editingId || "VAP-" + crypto.randomUUID(),
            patientName: document.getElementById("patientName").value,
            age: document.getElementById("age").value,
            sex: document.getElementById("sex").value,
            admissionDate: document.getElementById("admissionDate").value,
            unit: document.getElementById("unit").value,

            // Mechanical ventilation information
            intubationDate: document.getElementById("intubationDate").value,
            ventStart: document.getElementById("ventStart").value,
            airway: document.getElementById("airway").value,
            ventMode: document.getElementById("ventMode").value,
            ventReason: document.getElementById("ventReason").value,

            // Related records
            assessment: {},
            diagnostics: {}
        };

        // Get existing patient records
        let patients = JSON.parse(window.vapStorage.getItem("vapPatients")) || [];

        // Add new patient
        const existing = patients.findIndex(p => p.patientId === editingId);
        if (existing >= 0) patients[existing] = {...patients[existing], ...patient, assessment: patients[existing].assessment, diagnostics: patients[existing].diagnostics};
        else patients.push(patient);
        if (existing >= 0 && Object.keys(patient).filter(k=>!['assessment','diagnostics'].includes(k)).some(k=>patient[k]!==records().find(r=>r.patientId===editingId)?.[k])) { if(nextStage(records().find(r=>r.patientId===editingId))>1 && !confirm('Changing the profile clears later saved stages. Continue?')) return; delete patients[existing].screening; delete patients[existing].priorities; delete patients[existing].management; delete patients[existing].evaluation; delete patients[existing].assessment; delete patients[existing].diagnostics; }


        // Save records in Supabase
        await window.saveCloudCase(patients[existing >= 0 ? existing : patients.length-1]);
        editingId = patient.patientId;

        // Save current patient ID
        window.vapStorage.setItem("currentPatientId", patient.patientId);

        advance();
        } catch (error) { alert("Unable to save: " + error.message); }
    });

}


// =================================
// ASSESSMENT RECORD STORAGE
// =================================

const assessmentForm = document.getElementById("assessmentForm");

if (assessmentForm) {

    assessmentForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        try {

        // Get the currently selected patient
        const currentPatientId = window.vapStorage.getItem("currentPatientId");

        if (!currentPatientId) {
            alert("No patient selected. Please save patient information first.");
            return;
        }

        // Retrieve saved patient records
        let patients = JSON.parse(window.vapStorage.getItem("vapPatients")) || [];

        // Find the current patient
        const patientIndex = patients.findIndex(
            patient => patient.patientId === currentPatientId
        );

        if (patientIndex === -1) {
            alert("Patient record not found. Please save patient information again.");
            return;
        }

        // Collect checked clinical findings
        const findings = Array.from(
            document.querySelectorAll('input[name="findings"]:checked')
        ).map(input => input.value);

        // Collect assessment information
        const assessment = {
            dateRecorded: new Date().toISOString(),

            // Vital signs
            temperature: document.getElementById("temperature").value,
            systolic: document.getElementById("systolic").value,
diastolic: document.getElementById("diastolic").value,
            heartRate: document.getElementById("heartRate").value,
            respiratoryRate: document.getElementById("respiratoryRate").value,
            oxygenSaturation: document.getElementById("oxygenSaturation").value,

            // Respiratory assessment
            breathSounds: document.getElementById("breathSounds").value,
            secretions: document.getElementById("secretions").value,
            oxygenation: document.getElementById("oxygenation").value,

            // Clinical findings
            findings: findings,
            otherFindings: document.getElementById("otherFindings").value
        };

        // Attach assessment to patient record
        if(nextStage(patients[patientIndex])>2 && !confirm("Saving assessment clears later stages. Continue?")) return;
        patients[patientIndex].assessment = assessment; delete patients[patientIndex].diagnostics; delete patients[patientIndex].screening; delete patients[patientIndex].priorities; delete patients[patientIndex].management; delete patients[patientIndex].evaluation;

        // Save updated patient records
        await window.saveCloudCase(patients[patientIndex]);

        advance();
        } catch (error) { alert("Unable to save: " + error.message); }

        
    });

}


// =================================
// DIAGNOSTICS RECORD STORAGE
// =================================

const diagnosticsForm = document.getElementById("diagnosticsForm");

if (diagnosticsForm) {

    diagnosticsForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        try {

        // Get the currently selected patient
        const currentPatientId = window.vapStorage.getItem("currentPatientId");

        if (!currentPatientId) {
            alert("No patient selected. Please save patient information first.");
            return;
        }

        // Retrieve saved patients
        let patients = JSON.parse(window.vapStorage.getItem("vapPatients")) || [];

        // Find the current patient
        const patientIndex = patients.findIndex(
            patient => patient.patientId === currentPatientId
        );

        if (patientIndex === -1) {
            alert("Patient record not found. Please save patient information again.");
            return;
        }

        // Collect diagnostic information
        const diagnostics = {

            chestImaging: {
                imagingType: document.getElementById("imagingType").value,
                imagingDate: document.getElementById("imagingDate").value,
                imagingResult: document.getElementById("imagingResult").value,
                imagingNotes: document.getElementById("imagingNotes").value
            },

            cbc: {
                wbc: document.getElementById("wbc").value,
                neutrophils: document.getElementById("neutrophils").value,
                cbcDate: document.getElementById("cbcDate").value,
                cbcNotes: document.getElementById("cbcNotes").value
            },

            microbiology: {
                specimen: document.getElementById("specimen").value,
                cultureDate: document.getElementById("cultureDate").value,
                cultureResult: document.getElementById("cultureResult").value,
                organism: document.getElementById("organism").value,
                microNotes: document.getElementById("microNotes").value
            },

            dateRecorded: new Date().toISOString()
        };

        // Attach diagnostics to the patient
        if(nextStage(patients[patientIndex])>3 && !confirm("Saving diagnostics clears later stages. Continue?")) return;
        patients[patientIndex].diagnostics = diagnostics; delete patients[patientIndex].screening; delete patients[patientIndex].priorities; delete patients[patientIndex].management; delete patients[patientIndex].evaluation;

        // Save updated patient records
        await window.saveCloudCase(patients[patientIndex]);

        advance();
        } catch (error) { alert("Unable to save: " + error.message); }

        
    });

}


// =================================
// DISPLAY SELECTED PATIENT ON PATHWAY
// =================================

const patientSummaryMessage = document.getElementById(
    "patientSummaryMessage"
);

if (patientSummaryMessage) {

    const currentPatientId = window.vapStorage.getItem("currentPatientId");
    const patients = JSON.parse(
        window.vapStorage.getItem("vapPatients")
    ) || [];

    const patient = patients.find(
        p => p.patientId === currentPatientId
    );

    if (!patient) {
        patientSummaryMessage.textContent =
            "No patient selected. Please save patient information first.";
    } else {

        const assessment = patient.assessment || {};
        const diagnostics = patient.diagnostics || {};
        const imaging = diagnostics.chestImaging || {};
        const cbc = diagnostics.cbc || {};
        const microbiology = diagnostics.microbiology || {};

        const bloodPressure =
            assessment.systolic || assessment.diastolic
                ? `${assessment.systolic || "—"}/${assessment.diastolic || "—"} mmHg`
                : assessment.bloodPressure || "Not recorded";

        patientSummaryMessage.textContent = `
Patient ID: ${patient.patientId}
Name: ${patient.patientName || "Not recorded"}
Age: ${patient.age || "Not recorded"}
Location: ${patient.unit || "Not recorded"}

Ventilator Start: ${patient.ventStart || "Not recorded"}
Intubation Date: ${patient.intubationDate || "Not recorded"}

Blood Pressure: ${bloodPressure}
Temperature: ${assessment.temperature || "Not recorded"}
Oxygen Saturation: ${assessment.oxygenSaturation || "Not recorded"}

Chest Imaging: ${imaging.imagingResult || "Not recorded"}
WBC: ${cbc.wbc || "Not recorded"}
Culture Result: ${microbiology.cultureResult || "Not recorded"}
Organism: ${microbiology.organism || "Not recorded"}
        `.trim();
    }
}


// =================================
// Record management and restoration (simulated educational cases only).
let caseListCollapsed = null;
function renderRecords() {
 const panel = document.getElementById('recordPanel'); if (!panel) return;
 panel.replaceChildren();
 const make = (tag, text, cls, parent = panel) => { const el = document.createElement(tag); if(text) el.textContent=text; if(cls) el.className=cls; parent.append(el); return el; };
 const button = (parent, label, action, cls='case-button') => { const b=make('button',label,cls,parent); b.type='button'; b.addEventListener('click',async ()=>{try{await action();}catch(e){alert('Unable to manage case: '+e.message);}}); return b; };
 try {
 const list=records(), current=currentRecord();
 const collapseKey='vap:caseListCollapsed:'+window.vapUserId;
 if(caseListCollapsed===null){const saved=sessionStorage.getItem(collapseKey);caseListCollapsed=saved===null?list.length>5:saved==='1';}
 const deselect=()=>{
   if(patientForm && current && [...patientForm.elements].some(el=>el.id && typeof current[el.id]==='string' && el.value!==current[el.id]) && !confirm('Discard unsaved profile changes and deselect this case?'))return;
   window.vapStorage.removeItem('currentPatientId');
   if(stage>0){location.assign((document.body.dataset.root||'./')+'index.html');return;}
   if(patientForm){editingId=null;patientForm.reset();patientForm.querySelector('[type=submit]').textContent='Save Patient Information';applyAccess();}
   renderRecords();
 };

 // Preserve the simple selector on other clinical pages.
 if (!patientForm && stage!==-1) {
 make('h2','Shared learning case records'); 
 const select=make('select'); select.setAttribute('aria-label','Selected learning case');
 select.add(new Option('Select a case','')); list.forEach(p=>select.add(new Option(p.patientName+' — '+p.patientId,p.patientId))); select.value=current?.patientId||'';
 select.onchange=()=>{if(select.value){window.vapStorage.setItem('currentPatientId',select.value);location.reload();}else deselect();}; if(current)button(panel,'Deselect case',deselect); return;
 }
 const complete=p=>nextStage(p)===6;
 const header=make('div','','case-header'); make('h2','Patient Case Records','',header);
 const openCase=p=>{window.vapStorage.setItem('currentPatientId',p.patientId); if(!patientForm){location.assign(workflowUrl(0));return;} editingId=p.patientId; patientForm.reset(); restore(patientForm,p); patientForm.querySelector('[type=submit]').textContent='Update Patient Information'; applyAccess(); renderRecords(); patientForm.scrollIntoView({behavior:'smooth',block:'start'});};
 button(header,'+ New Case',()=>{window.vapStorage.removeItem('currentPatientId');if(!patientForm){location.assign(workflowUrl(0));return;}editingId=null;patientForm.reset();patientForm.querySelector('[type=submit]').textContent='Save Patient Information';applyAccess();renderRecords();patientForm.scrollIntoView({behavior:'smooth',block:'start'});},'case-button primary');
 make('p','Manage simulated learning cases. Shared cloud records. Only the creator can edit or delete.','case-note');
 const stats=make('div','','case-stats'); const finished=list.filter(complete).length;
 for(const [label,count] of [['Total cases',list.length],['In progress',list.length-finished],['Completed',finished]]){const tile=make('div','','case-stat',stats);make('strong',String(count),'',tile);make('span',label,'',tile);}
 const selection=make('div','','case-selection-bar');
 const status=make('p',current?'Selected case: '+current.patientName:'No case selected.','case-selected',selection);status.setAttribute('role','status');
 if(current)button(selection,'Deselect case',deselect);
 const toggle=button(selection,'',()=>{caseListCollapsed=!caseListCollapsed;sessionStorage.setItem(collapseKey,caseListCollapsed?'1':'0');syncCollapse();});
 const details=make('div','','case-list-details');details.id='caseListDetails';toggle.setAttribute('aria-controls',details.id);
 function syncCollapse(){details.hidden=caseListCollapsed;toggle.textContent=(caseListCollapsed?'Show':'Hide')+' cases ('+list.length+')';toggle.setAttribute('aria-expanded',String(!caseListCollapsed));}
 syncCollapse();
 const search=make('input','','case-search',details);search.type='search';search.placeholder='Search patient name or case ID';search.setAttribute('aria-label','Search cases');
 const rows=make('div','','case-list',details);
 function draw(){rows.replaceChildren();const q=search.value.trim().toLowerCase();const matches=list.filter(p=>`${p.patientName} ${p.patientId}`.toLowerCase().includes(q));if(!matches.length){make('p',list.length?'No matching cases.':'No saved cases yet. Select New Case to get started.','case-empty',rows);return;}
 for(const p of matches){const row=make('div','','case-row'+(p.patientId===current?.patientId?' selected':''),rows);const info=make('div','','case-info',row);make('strong',p.patientName||'Unnamed case','',info);make('small',`${p.patientId} · ${p.age ?? '—'} years · ${p.unit||'Location not recorded'}`,'',info);make('small',p.ownerId===window.vapUserId?'Your case':'Shared · read only','',info);make('small',complete(p)?'Completed — records saved':'In progress','',info);const actions=make('div','','case-actions',row);if(p.ownerId===window.vapUserId && !complete(p))button(actions,'Resume',()=>{window.vapStorage.setItem('currentPatientId',p.patientId);location.assign(workflowUrl(nextStage(p)));});button(actions,p.ownerId===window.vapUserId?'View / Edit':'View',()=>openCase(p));if(p.patientId===current?.patientId)button(actions,'Deselect',deselect);if(p.ownerId===window.vapUserId)button(actions,'Delete',async ()=>{if(!confirm('Delete this simulated case and all its saved findings?'))return;await window.deleteCloudCase(p.patientId);if(current?.patientId===p.patientId){window.vapStorage.removeItem('currentPatientId');if(!patientForm){location.reload();return;}editingId=null;patientForm.reset();patientForm.querySelector('[type=submit]').textContent='Save Patient Information';}applyAccess();renderRecords();},'case-button danger');}}
 search.addEventListener('input',draw);draw();
 }catch(error){make('p','Cloud records unavailable: '+error.message);}
}
function restore(form, data) { if(!form || !data) return; Object.entries(data).forEach(([key,value])=>{const el=document.getElementById(key); if(el && typeof value==='string') el.value=value;}); }
if (patientForm) { try { const p=currentRecord(); if(p){editingId=p.patientId;restore(patientForm,p);patientForm.querySelector('[type=submit]').textContent="Update Patient Information";}else{editingId=null;patientForm.reset();} } catch(e){console.warn(e);} }
renderRecords();
if(stage===-1 && document.getElementById('recordPanel') && sessionStorage.getItem('vap:completion:'+window.vapUserId)==='1'){
 sessionStorage.removeItem('vap:completion:'+window.vapUserId);
 const notice=document.createElement('p');notice.className='completion-notice';notice.setAttribute('role','status');notice.textContent='Clinical case completed successfully. All records have been saved. You may start a new case.';
 document.getElementById('recordPanel').before(notice);
}
const evaluationForm = document.getElementById("evaluationForm");
try {
 const selected=currentRecord();
 if(selected){restore(assessmentForm,selected.assessment); if(assessmentForm) assessmentForm.querySelectorAll('input[name="findings"]').forEach(el=>el.checked=(selected.assessment?.findings||[]).includes(el.value)); if(diagnosticsForm) Object.values(selected.diagnostics||{}).forEach(group=>{if(group && typeof group==='object')restore(diagnosticsForm,group);}); restore(evaluationForm,selected.evaluation);}
} catch(error) { console.warn("Unable to restore case",error); }
if(evaluationForm) evaluationForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const submit=evaluationForm.querySelector('[type=submit]');
 if(submit?.disabled)return;
 const selected=currentRecord();
 if(!selected || selected.ownerId!==window.vapUserId || nextStage(selected)<5){alert("Complete the required stages for your case first.");return;}
 const evaluation={...Object.fromEntries(new FormData(evaluationForm)),dateRecorded:new Date().toISOString()};
 if(submit)submit.disabled=true;
 try{await window.saveCloudCase({...selected,evaluation});}
 catch(error){alert("Unable to save: "+error.message);if(submit)submit.disabled=false;return;}
 window.vapStorage.removeItem('currentPatientId');
 editingId=null;
 evaluationForm.reset();
 sessionStorage.setItem('vap:completion:'+window.vapUserId,'1');
 location.replace((document.body.dataset.root||'../')+'index.html');
});

// Nursing priorities are selected and validated by the student.
const priorityForm=document.getElementById('priorityForm');
if(priorityForm){
 const p=currentRecord();
 const old=p?.priorities;
 if(old){priorityForm.elements.notes.value=old.notes||'';priorityForm.elements.goal.value=old.goal||'';priorityForm.querySelectorAll('[name=priority]').forEach(e=>e.checked=(old.items||[]).includes(e.value));}
 priorityForm.onsubmit=async e=>{e.preventDefault();const current=currentRecord();if(!current||current.ownerId!==window.vapUserId)return;const data=new FormData(priorityForm);const items=data.getAll('priority');if(!items.length){alert('Select at least one care priority.');return;}const b=priorityForm.querySelector('button');b.disabled=true;try{current.priorities={items,notes:data.get('notes').trim(),goal:data.get('goal').trim(),dateRecorded:new Date().toISOString()};delete current.screening;delete current.management;delete current.evaluation;await window.saveCloudCase(current);advance();}catch(err){alert(err.message);b.disabled=false;}};
}
function renderCareGuide() {
 const panel = document.getElementById('careGuide'); if (!panel) return;
 const add = (parent,tag,text) => {const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 const patient=currentRecord();
 if(!patient){add(panel,'p','Select or create a simulated patient case first.'); document.getElementById('evaluationForm')?.setAttribute('hidden','');return;}
 const a=patient.assessment||{}, d=patient.diagnostics||{}, pr=patient.priorities||{};
 add(panel,'h2',patient.patientName+' · '+patient.patientId);
 add(panel,'p','Selected nursing priorities: '+(pr.items||[]).join(', '));
 add(panel,'p','Expected outcome: '+(pr.goal||'Not recorded'));
 add(panel,'p',`Baseline: SpO₂ ${a.oxygenSaturation||'Not recorded'}%; temperature ${a.temperature||'Not recorded'} °C; WBC ${d.cbc?.wbc||'Not recorded'}; culture ${d.microbiology?.cultureResult||'Not recorded'}.`);
 const groups=[];
 groups.push(['Independent — prevention','Perform hand hygiene and review aspiration precautions and age-appropriate prevention measures.']);
 groups.push(['Dependent — prescribed care','Administer prescribed medications and therapies; monitor response and adverse effects.']);
 groups.push(['Collaborative — communication','Report abnormal findings and coordinate care with the clinical team.']);
 if ((a.oxygenSaturation!=='' && a.oxygenSaturation!=null && Number(a.oxygenSaturation)<92) || (a.findings||[]).includes('Worsening respiratory status') || /worsening|increased/i.test(a.oxygenation||'')) groups.push(['Oxygenation priority','Promptly reassess oxygenation, airway and ventilator function; escalate deterioration to the supervising clinical team. Use prescribed age-appropriate oxygen targets.']);
 if (/purulent|thick|increased/i.test(a.secretions||'') || /secretions/i.test((a.findings||[]).join(' '))) groups.push(['Airway clearance','Assess secretion burden and airway patency; provide suction when indicated according to protocol and reassess response.']);
 if (Number(a.temperature)>=38 || /positive/i.test(d.microbiology?.cultureResult||'')) groups.push(['Infection review','Review temperature trend and culture significance with the provider; monitor for systemic deterioration.']);
 const age=Number(patient.age);
 if(age>=18){groups.push(['Adult prevention — positioning','Maintain head elevation at 30–45 degrees when appropriate to limit aspiration.','prevention'],['Adult prevention — oral care','Provide daily toothbrushing when appropriate; avoid routine chlorhexidine.','prevention']);}
 else if(age>28/365 && age<18){groups.push(['Pediatric prevention','Use age-appropriate oral care (brush teeth or use gauze if edentulous) and elevate the head of the bed unless contraindicated.','prevention']);}
 else {groups.push(['Neonatal or uncertain age','Confirm age in days and gestational age; use neonatal-specific prevention protocols with the neonatal team.','prevention']);}
 groups.push(['Ventilator safety','Review readiness for extubation with the team daily when appropriate; change circuits only when soiled, malfunctioning or required by manufacturer instructions.','prevention']);
 if(panel.dataset.mode==='evaluation'){
  groups.length=0;
  groups.push(['Oxygenation and ventilation','Compare repeat SpO₂ and respiratory findings with baseline and prescribed targets. Record ventilator support changes.']);
  groups.push(['Infection and airway response','Compare temperature, secretion burden, clinical findings and relevant laboratory trends.']);
  groups.push(['Patient and family education','Explain infection prevention, hand hygiene, the purpose of ventilator care and how to communicate concerns. Tailor education to readiness and age.']);
  groups.push(['Goal achievement','Document actual response to interventions. Escalate deterioration; review unmet goals with the clinical team.']);
 }
 for(const [title,body,source] of groups){const detail=add(panel,'details','');detail.className='care-item';add(detail,'summary',title);add(detail,'p',body);if(source){const link=add(detail,'a',source==='prevention'?'Evidence: Klompas et al. (2022)':'Evidence: Kalil et al. (2016)');link.href='references.html#'+source;}}
 if(panel.dataset.mode==='evaluation'){const link=add(panel,'a','Review nursing intervention guidance');link.href='treatment.html';}
}
try {renderCareGuide();} catch(e){const panel=document.getElementById('careGuide');if(panel)panel.textContent='Unable to load case guidance: '+e.message;}
const ef=document.getElementById('evaluationForm');
if(ef){const output=document.createElement('p');output.setAttribute('role','status');output.className='care-feedback';ef.prepend(output);const update=()=>{const values=['oxygenation','infectionSigns','patientResponse','airwayClearance'].map(id=>document.getElementById(id)?.value||'');output.textContent=values.some(v=>['Worsened','Deteriorated','Ineffective'].includes(v))?'Deterioration or ineffective intervention reported: prompt clinical review is needed.':values.every(Boolean)?'Review documented responses against prescribed goals before selecting goal achievement.':'Enter follow-up findings to guide evaluation.';};ef.addEventListener('change',update);update(); const trend=document.createElement('p'); trend.className='care-feedback'; output.after(trend); const compare=()=>{const a=currentRecord()?.assessment||{}; const parts=[]; for(const [id,key,label,unit] of [['spo2','oxygenSaturation','SpO₂',' percentage points'],['temperature','temperature','Temperature',' °C']]){const v=document.getElementById(id)?.value,b=a[key]; if(v!=='' && v!=null && b!=='' && b!=null && Number.isFinite(Number(v)) && Number.isFinite(Number(b))){const diff=Number(v)-Number(b);parts.push(label+': '+(diff>0?'+':'')+diff.toFixed(1)+unit);}} trend.textContent=parts.join(' · ');}; ef.addEventListener('input',compare);compare();}

function applyAccess(){const p=currentRecord();const readOnly=!!p && p.ownerId!==window.vapUserId;for(const id of ['patientForm','assessmentForm','diagnosticsForm','evaluationForm','priorityForm']){const el=document.getElementById(id);if(el)el.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=readOnly);}for(const id of ['checkVentilatorEligibility','eventDate','ventOnEventDate','ventDayBefore']){const el=document.getElementById(id);if(el)el.disabled=readOnly;}const submit=patientForm?.querySelector('[type=submit]');if(submit&&readOnly)submit.textContent='Read-only shared case';let note=document.getElementById('cloudAccessNote');if(!note){note=document.createElement('p');note.id='cloudAccessNote';note.className='case-note';document.getElementById('recordPanel')?.after(note);}note.textContent=readOnly?'Shared case — only its creator can make changes.':'';}
applyAccess();

if(stage>=0){
 const panel=document.createElement('section');panel.className='form-section';panel.id='workflowProgress';
 const refresh=()=>{panel.replaceChildren();const p=currentRecord(),next=nextStage(p);const h=document.createElement('h2');h.textContent='Case progress — '+next+' of 6 stages';panel.append(h);const bar=document.createElement('progress');bar.max=6;bar.value=next;bar.className='workflow-progress';bar.setAttribute('aria-label','Clinical workflow progress');panel.append(bar);const text=document.createElement('p');text.textContent=next===6?'Documentation complete': 'Next required: '+workflowLabels[next];panel.append(text);const track=document.createElement('ol');track.className='ux-steps';workflowLabels.forEach((label,i)=>{const li=document.createElement('li');const a=document.createElement('a');a.href=workflowUrl(i);a.textContent=(i<next?'✓ ':i+1+'. ')+label;li.dataset.state=i<next?'done':i===next?'next':'locked';if(i===stage)a.setAttribute('aria-current','step');li.append(a);track.append(li);});panel.append(track);if(p&&next<6&&p.ownerId===window.vapUserId){const b=document.createElement('button');b.type='button';b.className='workflow-action-btn';b.textContent='Continue to '+workflowLabels[next]+' →';b.onclick=()=>goStage(next);panel.append(b);}};
 document.querySelector('main.content')?.prepend(panel);refresh();document.getElementById('recordPanel')?.addEventListener('click',()=>setTimeout(refresh,0));
 if(stage===4){const p=currentRecord();const form=document.createElement('form');form.className='form-section management-form';const heading=document.createElement('h2');heading.textContent='Nursing Interventions';const intro=document.createElement('p');intro.textContent='Document planned interventions based on the saved clinical findings.';form.append(heading,intro);const label=document.createElement('label');label.textContent='Document planned nursing interventions';const notes=document.createElement('textarea');notes.required=true;notes.id='managementNotes';notes.rows=5;notes.placeholder='Enter planned nursing interventions, monitoring requirements and management strategies…';label.htmlFor=notes.id;notes.value=p?.management?.notes||'';form.append(label,notes);const hint=document.createElement('p');hint.className='management-hint';hint.textContent='Required before proceeding to Evaluation.';form.append(hint);const b=document.createElement('button');b.type='submit';b.className='workflow-action-btn';b.textContent='Save and Continue to Evaluation →';form.append(b);document.getElementById('careGuide')?.after(form);if(p?.ownerId!==window.vapUserId){notes.disabled=true;b.disabled=true;}form.onsubmit=async e=>{e.preventDefault();if(!notes.value.trim())return;b.disabled=true;try{const current=currentRecord();current.management={notes:notes.value.trim(),dateRecorded:new Date().toISOString()};delete current.evaluation;await window.saveCloudCase(current);advance();}catch(err){alert(err.message);b.disabled=false;}};}
 if(stage===5)document.querySelectorAll('#evaluationForm select').forEach(el=>el.required=true);
}

} // accessible workflow stage
