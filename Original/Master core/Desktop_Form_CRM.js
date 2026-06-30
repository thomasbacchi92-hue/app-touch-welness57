/* master core/Desktop_Form_CRM.js - Salvataggi, CRM, Sconti, Sicurezza e Massaggi di Coppia Blindato */

window.sysPopulateOperators = function() {
    const selOp1 = document.getElementById("aOp");
    const selOp2 = document.getElementById("aOp2");
    if(!selOp1 || !window.allUsersData) return;

    const val1 = selOp1.value;
    const val2 = selOp2 ? selOp2.value : "";

    const dateEl = document.getElementById("aDate");
    const date = dateEl && dateEl.value ? dateEl.value : document.getElementById("mainDate").value;
    const ora = document.getElementById("aOra") ? document.getElementById("aOra").value : "10:00";
    const dur = document.getElementById("aDur") ? parseInt(document.getElementById("aDur").value) : 30;
    const currentId = document.getElementById("mId") ? document.getElementById("mId").value : "";

    const startM = window.tToM(ora);
    const endM = startM + dur + 10; // +10 per garantire la pulizia all'operatore

    const dayApps = window.db.app && window.db.app[date] ? window.normalizeFbArray(window.db.app[date]) : [];

    let opsHtml1 = '<option value="">-- Seleziona Operatore --</option>';
    let opsHtml2 = '<option value="">-- Selez. Operatore 2 --</option>';

    Object.values(window.allUsersData).forEach(u => {
        const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
        if(String(u.structureId) === String(window.twStructId) && !isGhost) {
            const fullName = `${u.name || ''} ${u.surname || ''}`.trim();
            const opNick = u.nick;

            let conflictApp = dayApps.find(a => {
                if(currentId && (a.id === currentId || a.linkedId === currentId)) return false;
                if((a.op || "").toLowerCase() !== opNick.toLowerCase()) return false;
                const aStart = window.tToM(a.ora);
                const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                return (startM < aEnd && endM > aStart);
            });

            const isBusy = !!conflictApp;
            const label = isBusy ? `🔴 ${fullName}` : `🟢 ${fullName}`;
            const conflictId = isBusy ? conflictApp.id : "";

            const disabled1 = (val2 !== "" && val2 === opNick) ? 'disabled' : '';
            const disabled2 = (val1 !== "" && val1 === opNick) ? 'disabled' : '';

            opsHtml1 += `<option value="${opNick}" data-busy="${isBusy}" data-conflict="${conflictId}" ${val1 === opNick ? 'selected' : ''} ${disabled1}>${label}</option>`;
            if(selOp2) opsHtml2 += `<option value="${opNick}" data-busy="${isBusy}" data-conflict="${conflictId}" ${val2 === opNick ? 'selected' : ''} ${disabled2}>${label}</option>`;
        }
    });

    selOp1.innerHTML = opsHtml1;
    if(selOp2) selOp2.innerHTML = opsHtml2;
};

// Injection Automatica del Modale di Conflitto (senza toccare index.html)
window.addEventListener('DOMContentLoaded', () => {
    if(!document.getElementById('smartOpConflictModal')) {
        const html = `
        <div id="smartOpConflictModal" class="modal-overlay" style="z-index:3000; display:none; align-items:center; justify-content:center; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); backdrop-filter:blur(4px); padding:15px;">
            <div class="modal-box" style="background:var(--bg-panel); padding:25px; border-radius:16px; width:100%; max-width:450px; border:1px solid var(--border-line); box-shadow:0 10px 30px rgba(0,0,0,0.8);">
                <h3 style="color:var(--red); margin-top:0; border-bottom:1px solid var(--border-line); padding-bottom:10px;"><i class="material-icons-round" style="vertical-align:middle">warning</i> CONFLITTO OPERATORE</h3>
                <p id="soc_text" style="font-size:14px; line-height:1.5; color:var(--text-main); margin-bottom:20px;"></p>
                <div class="form-group-modal" style="margin-bottom:15px;">
                    <label style="font-size:11px; font-weight:bold; color:var(--text-muted); text-transform:uppercase;">Scegli un sostituto libero (Semaforo Verde):</label>
                    <select id="soc_replOp" style="width:100%; background:var(--bg-body); color:var(--text-main); border:1px solid var(--border-line); padding:12px; border-radius:8px; outline:none; font-weight:bold; margin-top:5px;"></select>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px; margin-top:20px;">
                    <button style="width:100%; padding:14px; background:var(--accent); color:#0f172a; border:none; border-radius:8px; font-weight:900; cursor:pointer;" onclick="sysResolveConflict('NEW')">SOSTITUISCI SUL NUOVO APPUNTAMENTO</button>
                    <button style="width:100%; padding:14px; background:var(--gold); color:#0f172a; border:none; border-radius:8px; font-weight:900; cursor:pointer;" onclick="sysResolveConflict('OLD')">SOSTITUISCI SUL VECCHIO (Mantieni originale qui)</button>
                    <button style="width:100%; padding:14px; background:transparent; color:var(--text-muted); border:1px solid var(--border-line); border-radius:8px; font-weight:900; cursor:pointer;" onclick="document.getElementById('smartOpConflictModal').style.display='none'">ANNULLA OPERAZIONE</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
    }
});

window.sysOpenSmartConflictModal = function(mode, conflictApp, busyOpName, payload) {
    window.pendingSmartConflict = { mode, conflictApp, busyOpName, payload };
    
    const socText = document.getElementById('soc_text');
    socText.innerHTML = `L'operatore <b>${busyOpName}</b> è già impegnato con <b>${conflictApp.cog || 'N.D.'}</b> in Cabina ${conflictApp.cab} (Dalle ${conflictApp.ora}).<br><br>Come vuoi risolvere l'accavallamento?`;

    let replHtml = '<option value="">-- Seleziona Sostituto --</option>';
    
    const d = payload.selDate || payload.date;
    const newStartM = window.tToM(mode === 'move' ? payload.newOra : payload.appA.ora);
    const newEndM = newStartM + parseInt(mode === 'move' ? payload.appToMove.dur : payload.appA.dur) + 10;
    
    const oldStartM = window.tToM(conflictApp.ora);
    const oldEndM = oldStartM + parseInt(conflictApp.dur) + 10;

    const dayApps = window.normalizeFbArray(window.db.app[d]);

    Object.values(window.allUsersData).forEach(u => {
        const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
        if(String(u.structureId) === String(window.twStructId) && !isGhost && u.nick !== busyOpName) {
            const fullName = `${u.name || ''} ${u.surname || ''}`.trim();
            
            let busyForNew = dayApps.some(a => {
                if(a.id === conflictApp.id || a.id === (payload.appA?payload.appA.id:'') || a.id === (payload.appToMove?payload.appToMove.id:'')) return false;
                if((a.op || "").toLowerCase() !== u.nick.toLowerCase()) return false;
                const aStart = window.tToM(a.ora); const aEnd = aStart + (parseInt(a.dur)||30) + 10;
                return (newStartM < aEnd && newEndM > aStart);
            });
            
            let busyForOld = dayApps.some(a => {
                if(a.id === conflictApp.id || a.id === (payload.appA?payload.appA.id:'') || a.id === (payload.appToMove?payload.appToMove.id:'')) return false;
                if((a.op || "").toLowerCase() !== u.nick.toLowerCase()) return false;
                const aStart = window.tToM(a.ora); const aEnd = aStart + (parseInt(a.dur)||30) + 10;
                return (oldStartM < aEnd && oldEndM > aStart);
            });

            let isBusy = busyForNew || busyForOld;
            const label = isBusy ? `🔴 ${fullName} (Occupato)` : `🟢 ${fullName} (Libero)`;
            replHtml += `<option value="${u.nick}" ${isBusy ? 'disabled' : ''}>${label}</option>`;
        }
    });

    document.getElementById('soc_replOp').innerHTML = replHtml;
    document.getElementById('smartOpConflictModal').style.display = 'flex';
};

window.sysResolveConflict = function(target) {
    const replOp = document.getElementById('soc_replOp').value;
    if(!replOp) return window.showToast("Seleziona un operatore sostituto!");
    
    const { mode, conflictApp, busyOpName, payload } = window.pendingSmartConflict;
    const d = payload.selDate || payload.date;
    const appRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app/${d}`);

    document.getElementById('smartOpConflictModal').style.display = 'none';

    if (mode === 'move') {
        let apps = payload.appsArray;
        const movedIdx = apps.findIndex(x => x.id === payload.appToMove.id);
        const oldIdx = apps.findIndex(x => x.id === conflictApp.id);
        
        if(target === 'NEW') {
            apps[movedIdx].op = replOp;
            apps[movedIdx].ora = payload.newOra;
            apps[movedIdx].cab = parseInt(payload.newCab);
        } else if (target === 'OLD') {
            apps[oldIdx].op = replOp; 
            apps[movedIdx].ora = payload.newOra;
            apps[movedIdx].cab = parseInt(payload.newCab);
        }
        
        appRoot.set(apps).then(() => {
            window.showToast("Spostamento e sostituzione eseguiti!");
            if(typeof window.render === 'function') window.render();
        });

    } else if (mode === 'save') {
        let oldAppsCheck = payload.oldAppsCheck;
        const oldIdx = oldAppsCheck.findIndex(x => x.id === conflictApp.id);
        
        if (target === 'NEW') {
            if(payload.appB && payload.appB.op === busyOpName) {
                payload.appB.op = replOp;
            } else {
                payload.appA.op = replOp;
            }
            if(payload.appB) window.sysFinalizeSaveCouple(payload.appA, payload.appB, payload.selDate, payload.oldDate);
            else window.sysFinalizeSaveApp(payload.appA, payload.selDate, payload.oldDate);

        } else if (target === 'OLD') {
            if(oldIdx > -1) {
                oldAppsCheck[oldIdx].op = replOp;
                appRoot.set(oldAppsCheck).then(() => {
                    if(payload.appB) window.sysFinalizeSaveCouple(payload.appA, payload.appB, payload.selDate, payload.oldDate);
                    else window.sysFinalizeSaveApp(payload.appA, payload.selDate, payload.oldDate);
                });
            }
        }
    }
};

window.sysSaveRequest = function() {
    const d = document.getElementById("mainDate").value;
    const reqId = document.getElementById("mReqId").value;
    const nCog = document.getElementById('aCog').value.trim();
    const nCam = document.getElementById('aCam') ? document.getElementById('aCam').value : "";
    const nTel = document.getElementById('aTel') ? document.getElementById('aTel').value.trim() : "";
    const nNote = document.getElementById('aNote') ? document.getElementById('aNote').value.trim() : "";

    if(!reqId || !d) return;

    const reqRef = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/requests`);
    reqRef.child(d).once('value').then(snap => {
        let reqs = window.normalizeFbArray(snap.val());
        let reqIndex = reqs.findIndex(x => x.id === reqId);

        if(reqIndex > -1) {
            reqs[reqIndex].cog = nCog;
            reqs[reqIndex].cam = nCam;
            reqs[reqIndex].tel = nTel;
            reqs[reqIndex].note = nNote;
            
            let updates = {}; updates[d] = reqs;
            return reqRef.update(updates);
        }
    }).then(() => { window.sysClosePanelAndNotify("Richiesta Aggiornata!"); })
      .catch(err => { console.error(err); window.showErrorToast("Errore di rete"); });
};

window.sysSaveAppNote = function() {
    const id = document.getElementById("mId").value;
    const d = document.getElementById("mainDate").value;
    const nCog = document.getElementById('aCog').value.trim();
    const nCam = document.getElementById('aCam') ? document.getElementById('aCam').value : "";
    const nTel = document.getElementById('aTel') ? document.getElementById('aTel').value.trim() : "";
    const nNote = document.getElementById('aNote') ? document.getElementById('aNote').value.trim() : "";

    if(!id || !d) return;

    const appRef = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app`);
    appRef.child(d).once('value').then(snap => {
        let apps = window.normalizeFbArray(snap.val());
        let appIndex = apps.findIndex(x => x.id === id);

        if(appIndex > -1) {
            apps[appIndex].cog = nCog;
            apps[appIndex].cam = nCam;
            apps[appIndex].tel = nTel;
            apps[appIndex].note = nNote;
            
            if(apps[appIndex].linkedId) {
                let twinIndex = apps.findIndex(x => x.id === apps[appIndex].linkedId);
                if(twinIndex > -1) {
                    apps[twinIndex].cog = nCog;
                    apps[twinIndex].cam = nCam;
                    apps[twinIndex].tel = nTel;
                    apps[twinIndex].note = nNote;
                }
            }

            let updates = {}; updates[d] = apps;
            return appRef.update(updates);
        }
    }).then(() => { window.sysClosePanelAndNotify("Dati Appuntamento Aggiornati!"); })
      .catch(err => { console.error(err); window.showErrorToast("Errore di rete"); });
};

window.sysCheckCustomerInput = function() {
    const val = document.getElementById('aCog').value.toLowerCase().trim();
    const suggBox = document.getElementById('cogSuggestions');
    if(val.length >= 3) {
        const matches = window.globalCustomers.filter(c => c.nome && c.nome.toLowerCase().includes(val));
        if(matches.length > 0) {
            suggBox.innerHTML = matches.map(c => `<div class="auto-item" onclick="sysSelectCustomer('${c.nome.replace(/'/g, "\\'")}', '${c.tel||''}', '${c.dataNascita||''}', '${c.codCliente||''}')"><div><b>${c.nome}</b><br><span style="color:var(--text-muted)">${c.tel ? c.tel : 'N.D.'}</span></div><i class="material-icons-round" style="color:var(--accent);">add</i></div>`).join('');
            suggBox.style.display = 'block';
        } else suggBox.style.display = 'none';
    } else suggBox.style.display = 'none';
};

window.sysSelectCustomer = function(nome, tel, dob, codCliente) { 
    document.getElementById('aCog').value = nome; 
    document.getElementById('aTel').value = tel; 
    if(document.getElementById('aDataNascita')) document.getElementById('aDataNascita').value = dob; 
    if(document.getElementById('aCodCliente')) document.getElementById('aCodCliente').value = codCliente; 
    document.getElementById('cogSuggestions').style.display = 'none'; 
};

document.addEventListener('click', e => { 
    if(e.target.id !== 'aCog' && document.getElementById('cogSuggestions')) document.getElementById('cogSuggestions').style.display = 'none'; 
});

window.sysToggleLocalCRM = function() {
    const crm = document.getElementById('crmView');
    if(!crm) { window.location.href = 'index.html?view=crm'; return; }
    const grid = document.getElementById('mainGrid');
    const dateCtrl = document.getElementById('mainDateControls');
    if(crm.style.display === 'none') {
        if(grid) grid.style.display = 'none'; 
        if(dateCtrl) dateCtrl.style.display = 'none';
        crm.style.display = 'flex'; window.sysRenderLocalCRM();
    } else {
        crm.style.display = 'none'; 
        if(grid) grid.style.display = 'flex'; 
        if(dateCtrl) dateCtrl.style.display = 'flex';
    }
};

window.sysRenderLocalCRM = function() {
    const tbody = document.getElementById('localCRMTableBody'); if(!tbody) return;
    const query = (document.getElementById('searchLocalCRM').value || '').toLowerCase();
    const sid = window.twStructId;
    let structClients = []; let namesInStruct = new Set();
    for(let d in window.db.app) { let dayApps = window.normalizeFbArray(window.db.app[d]); dayApps.forEach(a => { if(a.cog) namesInStruct.add(a.cog.toLowerCase().trim()); }); }
    window.globalCustomers.forEach(c => {
        if(c.structId === sid || namesInStruct.has((c.nome||'').toLowerCase().trim())) {
            if(!query || (c.nome||'').toLowerCase().includes(query) || (c.tel||'').includes(query)) structClients.push(c);
        }
    });
    structClients.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    tbody.innerHTML = "";
    if(structClients.length === 0) { tbody.innerHTML = "<tr><td colspan='5' style='text-align:center; padding:20px; color:var(--text-muted)'>Nessun cliente registrato.</td></tr>"; return; }
    structClients.forEach(c => {
        const hasPrivacy = c.docs && Object.keys(c.docs).length > 0;
        const dotColor = hasPrivacy ? 'var(--green)' : 'var(--red)'; const dotTitle = hasPrivacy ? 'Privacy Ok' : 'Manca Privacy';
        const dateStr = c.dataNascita ? c.dataNascita.split('-').reverse().join('/') : 'N.D.';
        const safeName = (c.nome || 'N.D.').replace(/'/g, "\\'");
        tbody.innerHTML += `<tr class="clickable" onclick="sysOpenCustomerProfile(event, '${safeName}')">
                <td style="text-align:center"><div style="width:14px; height:14px; border-radius:50%; background:${dotColor}; margin:0 auto; box-shadow:0 0 5px ${dotColor}" title="${dotTitle}"></div></td>
                <td><b style="color:var(--text-main); text-transform:uppercase; font-size:14px;">${c.nome}</b></td>
                <td>${c.tel || 'N.D.'}</td>
                <td style="color:var(--text-muted); font-size:13px;">${dateStr}</td>
                <td style="text-align:right"><button class="btn-action btn-sm btn-outline">APRI</button></td>
            </tr>`;
    });
};

window.sysOpenProfileTab = function(tabName) {
    document.querySelectorAll('#customerProfileModal .tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('#customerProfileModal .tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById('tab-' + tabName).classList.add('active');
    event.currentTarget.classList.add('active');
};

window.sysOpenCustomerProfile = function(e, name) {
    e.stopPropagation(); if(!name) return;
    let custId = null; let custData = { tel: 'N.D.', dataNascita: 'N.D.', note: '', docs: {} };
    const target = window.globalCustomers.find(c => c.nome && c.nome.toLowerCase() === name.toLowerCase());
    if(target) { custId = target.id; custData = target; }
    document.getElementById('cp_nome').innerText = name.toUpperCase(); document.getElementById('cp_tel').innerText = custData.tel || 'N.D.'; document.getElementById('cp_dob').innerText = custData.dataNascita ? custData.dataNascita.split('-').reverse().join('/') : 'N.D.'; document.getElementById('cp_note').value = custData.note || '';
    let history = []; let totalSpent = 0;
    
    const srvList = Array.isArray(window.db.servizi) ? window.db.servizi : Object.values(window.db.servizi || {});

    for(let d in window.db.app) {
        let dayApps = window.normalizeFbArray(window.db.app[d]);
        dayApps.forEach(a => {
            if(a.cog && a.cog.toLowerCase() === name.toLowerCase()) {
                if(a.linkedId && a.price === 0) return;

                let price = parseFloat(a.price) || parseFloat(a.prezzo) || 0;
                if(price === 0 && a.serv) { 
                    const srv = srvList.find(s => s && a.serv.includes(s.nome)); 
                    if(srv && srv.prezzo) price = parseFloat(srv.prezzo); 
                }
                if(a.pagato) totalSpent += price;
                history.push({ date: d, struct: "Questa SPA", serv: a.serv||'-', op: a.op||'-', price: price, pagato: a.pagato });
            }
        });
    }
    document.getElementById('cp_spent').innerText = totalSpent.toFixed(2) + ' €';
    history.sort((a,b) => b.date.localeCompare(a.date));
    const hBody = document.getElementById('cp_history');
    hBody.innerHTML = history.map(h => { const badge = h.pagato ? `<span style="color:var(--green); font-size:10px; font-weight:bold">PAGATO</span>` : `<span style="color:var(--red); font-size:10px; font-weight:bold">DA PAGARE</span>`; return `<tr><td>${h.date.split('-').reverse().join('/')}</td><td><b>${h.struct}</b></td><td>${h.serv} <br><span style="font-size:11px; color:var(--text-muted)">Op: ${h.op}</span></td><td style="text-align:right"><b>${h.price.toFixed(2)}€</b> <br>${badge}</td></tr>`; }).join('');
    if(history.length===0) hBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding:15px; color:var(--text-muted)'>Nessun trattamento in questa SPA.</td></tr>";

    const docsTable = document.getElementById('cp_docs_table');
    if(docsTable) {
        docsTable.innerHTML = "";
        if(custData.docs && Object.keys(custData.docs).length > 0) {
            Object.entries(custData.docs).forEach(([docId, doc]) => { docsTable.innerHTML += `<tr><td>${doc.dataInserimento || '-'}</td><td><b>${doc.nomeDoc || 'Documento'}</b></td><td style="text-align:right"><a href="${doc.link}" target="_blank" class="btn-action btn-sm btn-outline" style="background:rgba(16,185,129,0.1); color:var(--green); border-color:var(--green);"><i class="material-icons-round">picture_as_pdf</i> VEDI PDF</a></td></tr>`; });
        } else { docsTable.innerHTML = "<tr><td colspan='3' style='text-align:center; padding:20px; color:var(--text-muted)'>Nessun documento firmato o caricato per questo cliente.</td></tr>"; }
    }
    window.currentOpenedCustomerId = custId; document.getElementById('customerProfileModal').style.display = 'flex';
    window.sysOpenProfileTab('history'); 
};

window.sysSaveCustomerNote = function() {
    const note = document.getElementById('cp_note').value;
    if(window.currentOpenedCustomerId) { firebase.database().ref('MASTER_ADMIN_DB/global_customers/' + window.currentOpenedCustomerId).update({ note: note }); window.showToast("Nota aggiornata nel CRM!"); }
};

window.sysSetDiscountType = function(type) {
    document.getElementById('aDiscountType').value = type;
    document.getElementById('btnScontoPerc').style.background = type === 'perc' ? 'var(--accent)' : 'transparent';
    document.getElementById('btnScontoPerc').style.color = type === 'perc' ? '#0f172a' : 'var(--text-main)';
    document.getElementById('btnScontoEuro').style.background = type === 'euro' ? 'var(--accent)' : 'transparent';
    document.getElementById('btnScontoEuro').style.color = type === 'euro' ? '#0f172a' : 'var(--text-main)';
    window.sysCalculatePrice();
};

window.sysCalculatePrice = function() {
    const base = parseFloat(document.getElementById('aBasePrice').value) || 0;
    const type = document.getElementById('aDiscountType').value || 'euro';
    const val = parseFloat(document.getElementById('discountValue').value) || 0;
    
    let finalPrice = base;
    if (val > 0) {
        if(type === 'euro') {
            finalPrice = base - val;
        } else if(type === 'perc') {
            finalPrice = base - (base * (val / 100));
        }
    }
    
    if(finalPrice < 0) finalPrice = 0;
    document.getElementById('aPrice').value = finalPrice.toFixed(2);
    window.sysRenderServiceBox(); 
};

window.sysRemoveDiscount = function(silent = false) {
    const mod = document.getElementById('discountModule');
    const btn = document.getElementById('btnShowDiscount');
    if(mod) mod.style.display = 'none';
    if(btn) btn.style.display = 'block';
    
    const valInput = document.getElementById('discountValue');
    if(valInput) valInput.value = '';
    
    window.sysSetDiscountType('euro'); 
};

window.sysRenderServiceBox = function() {
    const area = document.getElementById('serviceRenderArea'); 
    const sName = document.getElementById('aServ').value;
    
    if(sName) { 
        const baseP = parseFloat(document.getElementById('aBasePrice').value) || 0;
        const finalP = parseFloat(document.getElementById('aPrice').value) || 0;
        const dur = document.getElementById('aDur').value || 30;
        
        let priceHtml = ``;
        if(finalP < baseP) {
            priceHtml = `<span style="text-decoration:line-through; opacity:0.6; margin-right:6px;">${baseP.toFixed(2)}€</span><span style="color:var(--gold); font-weight:900; font-size:14px;">${finalP.toFixed(2)} €</span>`;
        } else {
            priceHtml = `<span style="font-weight:900; font-size:14px;">${finalP.toFixed(2)} €</span>`;
        }
        
        area.innerHTML = `<div class="selected-service-badge">
                            <div class="info">
                                <b>${sName}</b>
                                <span>${dur} min | ${priceHtml}</span>
                            </div>
                            <div class="icon-del" onclick="sysExecuteRemoveService()">
                                <i class="material-icons-round" style="font-size:14px;">close</i>
                            </div>
                          </div>`; 
    } 
    else { 
        area.innerHTML = `<button class="btn-add-service" onclick="sysOpenServiceSelector()"><i class="material-icons-round" style="color:var(--accent); font-size:18px;">add_circle</i> AGGIUNGI SERVIZIO</button>`; 
    }
};

window.sysFilterServices = function() { 
    const val = document.getElementById('searchServiceInput').value.toLowerCase(); 
    document.querySelectorAll('.serv-item').forEach(el => { 
        const name = el.getAttribute('data-name') || '';
        el.style.display = name.includes(val) ? 'flex' : 'none'; 
    }); 
};

window.sysOpenServiceSelector = function() {
    const listUI = document.getElementById('serviziUIList'); 
    listUI.innerHTML = ""; document.getElementById('searchServiceInput').value = ""; 
    
    let rawList = window.db.servizi || []; 
    let servList = Array.isArray(rawList) ? rawList : Object.values(rawList);
    servList = servList.filter(s => s && s.nome);
    
    if(servList.length === 0) { listUI.innerHTML = "<div style='text-align:center; padding:20px; color:var(--text-muted); font-size:12px'>Nessun servizio abilitato in questa Struttura.</div>"; } 
    else {
        servList.forEach((s, index) => {
            const sId = s.id || ('SV_TEMP_' + index); s.id = sId;
            const isC = s.isCouple ? '<span style="background:var(--purple); color:white; font-size:9px; padding:2px 5px; border-radius:4px; margin-left:5px;">COPPIA</span>' : '';
            const div = document.createElement('div'); div.className = 'serv-item'; div.id = 'srvUI_' + sId; div.setAttribute('data-name', s.nome.toLowerCase());
            div.innerHTML = `<i class="material-icons-round" style="color:var(--text-muted); font-size:18px;">spa</i><div class="serv-info"><b>${s.nome} ${isC}</b><span style="color:var(--accent); margin-left:10px; display:block;">${s.durata || 30} min - ${parseFloat(s.prezzo || 0).toFixed(2)} €</span></div>`;
            div.onclick = function() { window.sysTempSelectService(sId); }; listUI.appendChild(div);
        });
    }
    window.tempSelectedServiceId = null; document.getElementById('serviceSelectModal').style.display = 'flex';
};

window.sysTempSelectService = function(id) { 
    document.querySelectorAll('.serv-item').forEach(x => x.classList.remove('active')); 
    const el = document.getElementById('srvUI_' + id); if(el) el.classList.add('active'); 
    
    const srvList = Array.isArray(window.db.servizi) ? window.db.servizi : Object.values(window.db.servizi);
    const s = srvList.find(x => x && x.id === id); 
    if(s) { window.tempSelectedServiceId = { nome: s.nome, dur: s.durata, price: s.prezzo, isCouple: s.isCouple }; }
};

window.sysConfirmServiceSelection = function() { 
    if(window.tempSelectedServiceId) { 
        document.getElementById('aServ').value = window.tempSelectedServiceId.nome; 
        document.getElementById('aDur').value = window.tempSelectedServiceId.dur; 
        document.getElementById('aBasePrice').value = window.tempSelectedServiceId.price;
        
        window.sysCalculatePrice(); 
        
        const coupleFields = document.getElementById('coupleFields');
        const isCoupleInput = document.getElementById('aIsCouple');
        if(window.tempSelectedServiceId.isCouple === true || window.tempSelectedServiceId.isCouple === "true") {
            if(coupleFields) coupleFields.style.display = 'block';
            if(isCoupleInput) isCoupleInput.value = "true";
        } else {
            if(coupleFields) coupleFields.style.display = 'none';
            if(isCoupleInput) isCoupleInput.value = "false";
        }
        
        if(typeof window.sysPopulateOperators === 'function') window.sysPopulateOperators();
        document.getElementById('serviceSelectModal').style.display = 'none'; 
    } else { 
        window.showToast("Seleziona un trattamento prima di confermare."); 
    } 
};

window.sysExecuteRemoveService = function() { 
    document.getElementById('aServ').value = ""; 
    document.getElementById('aDur').value = "30"; 
    document.getElementById('aPrice').value = "0"; 
    document.getElementById('aBasePrice').value = "0"; 
    
    if(document.getElementById('coupleFields')) document.getElementById('coupleFields').style.display = 'none';
    if(document.getElementById('aIsCouple')) document.getElementById('aIsCouple').value = "false";
    
    window.sysRemoveDiscount(true);
    if(typeof window.sysPopulateOperators === 'function') window.sysPopulateOperators();
};

window.sysOpenSlot = function(ora, cab) {
    if (document.getElementById('sideForm').classList.contains('active')) { 
        document.getElementById("aOra").value = ora; 
        document.getElementById("aCab").value = cab; 
        window.sysPopulateOperators();
        window.showToast(`Orario aggiornato alle ${ora}`); 
        return; 
    }
    
    window.sysApplyAgendaUI();

    document.getElementById('sideForm').classList.remove('request-mode'); 
    document.getElementById("sidebarTitle").innerText = "Nuovo Appuntamento"; 
    document.getElementById("sidebarTitle").style.color = "var(--gold)";
    
    document.getElementById("mId").value = ""; 
    document.getElementById("mReqId").value = ""; 
    
    const cd = document.getElementById("mainDate").value; 
    document.getElementById("aDate").value = cd; 
    document.getElementById("mOldDate").value = cd; 
    document.getElementById("aOra").value = ora; 
    document.getElementById("aCab").value = cab;
    
    ['aCam', 'aCog', 'aTel', 'aDataNascita', 'aOp', 'aNote', 'aFattura', 'aCodCliente'].forEach(id => { 
        const el=document.getElementById(id); 
        if(el) el.value = ""; 
    });
    
    if(document.getElementById('coupleFields')) document.getElementById('coupleFields').style.display = 'none';
    if(document.getElementById('aIsCouple')) document.getElementById('aIsCouple').value = "false";
    if(document.getElementById('aCab2')) document.getElementById('aCab2').value = "";
    if(document.getElementById('aOp2')) document.getElementById('aOp2').value = "";

    document.getElementById('aServ').value = ""; 
    document.getElementById('aDur').value = "30"; 
    document.getElementById('aPrice').value = "0"; 
    document.getElementById('aBasePrice').value = "0"; 
    window.sysRemoveDiscount(true);
    
    if(document.getElementById("aPatologie")) document.getElementById("aPatologie").value = "";
    if(document.getElementById("patologieWrapper")) { 
        document.getElementById("patologieWrapper").style.display = "none"; 
        document.getElementById("btnShowPatologie").style.display = "block"; 
    }

    if(document.getElementById("aEseguito")) document.getElementById("aEseguito").checked = false;
    if(document.getElementById("uiPrivacyBox")) document.getElementById("uiPrivacyBox").style.display = "block";
    
    document.getElementById("btnSaveAppStandard").style.display = "flex"; 
    document.getElementById("editActionButtons").style.display = "none"; 
    document.getElementById("reqActionButtons").style.display = "none";
    
    window.sysPopulateOperators();
    document.getElementById('sideForm').classList.add('active');
};

window.sysOpenEdit = function(id) {
    const d = document.getElementById("mainDate").value; 
    let apps = window.normalizeFbArray(window.db.app[d]);
    let app = apps.find(x => x.id === id); 
    if(!app) return;
    
    if(app.isCouple && app.linkedId && app.price === 0) {
        const primaryTwin = apps.find(x => x.id === app.linkedId);
        if(primaryTwin) app = primaryTwin;
    }

    window.sysApplyAgendaUI();

    document.getElementById('sideForm').classList.remove('request-mode'); 
    document.getElementById("sidebarTitle").innerText = "Modifica Appuntamento"; 
    document.getElementById("sidebarTitle").style.color = "var(--gold)";
    
    document.getElementById("mId").value = app.id; 
    document.getElementById("mReqId").value = ""; 
    document.getElementById("aDate").value = d; 
    document.getElementById("mOldDate").value = d;
    document.getElementById("aOra").value = app.ora; 
    document.getElementById("aCab").value = app.cab;
    
    document.getElementById("aCam").value = app.cam || "";
    document.getElementById("aCog").value = app.cog || ""; 
    document.getElementById("aTel").value = app.tel || "";
    if(document.getElementById("aFattura")) document.getElementById("aFattura").value = app.fattura || "";
    if(document.getElementById("aCodCliente")) document.getElementById("aCodCliente").value = app.codCliente || "";
    
    if(document.getElementById("aDataNascita")) document.getElementById("aDataNascita").value = app.dataNascita || "";
    document.getElementById("aNote").value = app.note || ""; 
    
    if(app.isCouple && app.linkedId) {
        const twin = apps.find(x => x.id === app.linkedId);
        if(twin) {
            if(document.getElementById('coupleFields')) document.getElementById('coupleFields').style.display = 'block';
            if(document.getElementById('aIsCouple')) document.getElementById('aIsCouple').value = "true";
            if(document.getElementById('aCab2')) document.getElementById('aCab2').value = twin.cab || "";
        }
    } else {
        if(document.getElementById('coupleFields')) document.getElementById('coupleFields').style.display = 'none';
        if(document.getElementById('aIsCouple')) document.getElementById('aIsCouple').value = "false";
    }

    if(document.getElementById("aEseguito")) document.getElementById("aEseguito").checked = app.eseguito === true;
    
    if(document.getElementById("aPatologie")) document.getElementById("aPatologie").value = app.patologie || "";
    if(document.getElementById("patologieWrapper")) {
        if(app.patologie && app.patologie.trim() !== "") { 
            document.getElementById("patologieWrapper").style.display = "block"; 
            document.getElementById("btnShowPatologie").style.display = "none"; 
        } else { 
            document.getElementById("patologieWrapper").style.display = "none"; 
            document.getElementById("btnShowPatologie").style.display = "block"; 
        }
    }

    if(document.getElementById("uiPrivacyBox")) document.getElementById("uiPrivacyBox").style.display = "block";
    
    if(app.serv) { 
        document.getElementById('aServ').value = app.serv; 
        document.getElementById('aDur').value = app.dur || 30; 
        
        const bPrice = app.basePrice !== undefined ? app.basePrice : (app.price || 0);
        document.getElementById('aBasePrice').value = bPrice;
        document.getElementById('aPrice').value = app.price || 0;
        
        if(app.discountValue > 0) {
            document.getElementById('discountModule').style.display = 'block';
            document.getElementById('btnShowDiscount').style.display = 'none';
            document.getElementById('discountValue').value = app.discountValue;
            
            document.getElementById('aDiscountType').value = app.discountType || 'euro';
            document.getElementById('btnScontoPerc').style.background = app.discountType === 'perc' ? 'var(--accent)' : 'transparent';
            document.getElementById('btnScontoPerc').style.color = app.discountType === 'perc' ? '#0f172a' : 'var(--text-main)';
            document.getElementById('btnScontoEuro').style.background = app.discountType === 'euro' ? 'var(--accent)' : 'transparent';
            document.getElementById('btnScontoEuro').style.color = app.discountType === 'euro' ? '#0f172a' : 'var(--text-main)';
        } else {
            window.sysRemoveDiscount(true);
        }
    } else { 
        document.getElementById('aServ').value = ""; 
        window.sysRemoveDiscount(true);
    }
    
    window.sysRenderServiceBox(); 
    
    document.getElementById("aOp").value = app.op || ""; 
    if(app.isCouple && app.linkedId) {
        const twin = apps.find(x => x.id === app.linkedId);
        if(twin) document.getElementById("aOp2").value = twin.op || ""; 
    }
    
    window.sysPopulateOperators();
    
    document.getElementById("btnSaveAppStandard").style.display = "flex"; 
    document.getElementById("editActionButtons").style.display = "flex"; 
    document.getElementById("reqActionButtons").style.display = "none";
    
    document.getElementById('sideForm').classList.add('active');
};

window.sysOpenRequestSidebar = function(reqId) {
    const d = document.getElementById("mainDate").value; 
    let reqs = window.normalizeFbArray(window.db.requests[d]); 
    const req = reqs.find(x => x.id === reqId); 
    if(!req) return;
    
    window.sysApplyAgendaUI();

    document.getElementById('sideForm').classList.add('request-mode'); 
    document.getElementById("sidebarTitle").innerText = "GESTISCI RICHIESTA"; 
    document.getElementById("sidebarTitle").style.color = "var(--purple)";
    
    document.getElementById("mId").value = ""; 
    document.getElementById("mReqId").value = req.id; 
    document.getElementById("reqConfOldOra").value = req.ora; 
    document.getElementById("aDate").value = d; 
    document.getElementById("mOldDate").value = d; 
    document.getElementById("aOra").value = req.ora; 
    document.getElementById("aCab").value = req.cab;
    document.getElementById("aCam").value = req.cam || "";
    document.getElementById("aCog").value = req.cog || ""; 
    document.getElementById("aTel").value = req.tel || ""; 
    if(document.getElementById("aFattura")) document.getElementById("aFattura").value = "";
    if(document.getElementById("aCodCliente")) document.getElementById("aCodCliente").value = "";
    if(document.getElementById("aDataNascita")) document.getElementById("aDataNascita").value = req.dataNascita || "";
    document.getElementById("aOp").value = ""; 
    document.getElementById("aNote").value = req.note || ""; 
    
    if(document.getElementById('coupleFields')) document.getElementById('coupleFields').style.display = 'none';
    if(document.getElementById('aIsCouple')) document.getElementById('aIsCouple').value = "false";

    if(document.getElementById("aPatologie")) document.getElementById("aPatologie").value = "";
    if(document.getElementById("patologieWrapper")) { 
        document.getElementById("patologieWrapper").style.display = "none"; 
        document.getElementById("btnShowPatologie").style.display = "block"; 
    }

    if(document.getElementById("uiPrivacyBox")) document.getElementById("uiPrivacyBox").style.display = "none";
    
    if(req.serv) { 
        document.getElementById('aServ').value = req.serv; 
        document.getElementById('aDur').value = req.dur || 30; 
        document.getElementById('aBasePrice').value = req.price || 0;
        document.getElementById('aPrice').value = req.price || 0;
        window.sysRemoveDiscount(true);
    } else { 
        document.getElementById('aServ').value = ""; 
    }
    
    window.sysRenderServiceBox(); 
    window.sysPopulateOperators();
    
    document.getElementById("btnSaveAppStandard").style.display = "none"; 
    document.getElementById("editActionButtons").style.display = "none"; 
    document.getElementById("reqActionButtons").style.display = "flex";
    
    document.getElementById('sideForm').classList.add('active');
};

window.sysSaveApp = function() {
    try {
        const selDate = document.getElementById("aDate").value; const oldDate = document.getElementById("mOldDate").value;
        if(window.isDayClosed(selDate) || (oldDate && window.isDayClosed(oldDate))) {
            return window.showErrorToast("⛔ GIORNATA CHIUSA: Impossibile aggiungere o modificare in questa data.");
        }
        const id = document.getElementById("mId").value || "APP"+Date.now(); 
        const sName = document.getElementById('aServ').value;
        if(!selDate || !sName) return window.showToast("Mancano dati fondamentali!");
        
        const isCoupleInput = document.getElementById("aIsCouple");
        const isCouple = isCoupleInput ? isCoupleInput.value === "true" : false;

        const nCog = document.getElementById('aCog').value.trim(); 
        const nTel = document.getElementById('aTel') ? document.getElementById('aTel').value.trim() : ""; 
        const nDataNascita = document.getElementById('aDataNascita') ? document.getElementById('aDataNascita').value : "";
        const nCam = document.getElementById('aCam') ? document.getElementById('aCam').value : "";
        const opVal = document.getElementById("aOp") ? document.getElementById("aOp").value : "";
        const opVal2 = document.getElementById("aOp2") ? document.getElementById("aOp2").value : "";
        const noteVal = document.getElementById("aNote") ? document.getElementById("aNote").value : "";
        const pPatologie = document.getElementById("aPatologie") ? document.getElementById("aPatologie").value.trim() : "";
        const tEseg = document.getElementById("aEseguito") ? document.getElementById("aEseguito").checked : false; 
        
        const nFattura = document.getElementById('aFattura') ? document.getElementById('aFattura').value.trim() : "";
        const nCodCliente = document.getElementById('aCodCliente') ? document.getElementById('aCodCliente').value.trim() : "";
        
        if(nCog) { 
            const ex = window.globalCustomers.find(c => c.nome && c.nome.toLowerCase() === nCog.toLowerCase()); 
            if(!ex) { 
                firebase.database().ref('MASTER_ADMIN_DB/global_customers').push({ nome: nCog, tel: nTel, dataNascita: nDataNascita, codCliente: nCodCliente, structId: window.twStructId, created_at: new Date().toISOString() }); 
            } else if (nCodCliente && ex.codCliente !== nCodCliente) {
                firebase.database().ref('MASTER_ADMIN_DB/global_customers/' + ex.id).update({codCliente: nCodCliente});
            }
        }
        
        const basePrice = parseFloat(document.getElementById("aBasePrice").value) || 0;
        const finalPrice = parseFloat(document.getElementById("aPrice").value) || 0;
        const dType = document.getElementById('aDiscountType').value || "euro";
        const dVal = parseFloat(document.getElementById('discountValue').value) || 0;
        const newOra = document.getElementById("aOra").value || "10:00";
        const newCab1 = parseInt(document.getElementById("aCab").value) || 1;
        const newDur = parseInt(document.getElementById("aDur").value) || 30;

        let previousPagato = false;
        let oldAppsCheck = window.normalizeFbArray(window.db.app[selDate]);
        if(id && oldDate) {
            let oldList = window.normalizeFbArray(window.db.app[oldDate]);
            let existA = oldList.find(x => x.id === id);
            if(existA) previousPagato = existA.pagato === true;
        }

        let appA = { 
            id: id, 
            ora: newOra, cab: newCab1, op: opVal, serv: sName, dur: newDur,
            cam: nCam, cog: nCog, tel: nTel, dataNascita: nDataNascita, 
            price: finalPrice, basePrice: basePrice, discountType: dType, discountValue: dVal,
            note: noteVal, patologie: pPatologie, eseguito: tEseg, pagato: previousPagato,
            fattura: nFattura, codCliente: nCodCliente,
            isCouple: isCouple, linkedId: isCouple ? "TWIN_" + id : null
        };

        if (window.sanitizePayload) appA = window.sanitizePayload(appA);

        const newStart = window.tToM(newOra);
        const newEnd = newStart + newDur;
        let hardCollision = false; let shadowCollision = false;

        oldAppsCheck.forEach(a => {
            if(a.id === appA.id || parseInt(a.cab) !== newCab1) return;
            const aStart = window.tToM(a.ora); const aEnd = aStart + (parseInt(a.dur) || 30);
            if(newStart < aEnd && newEnd > aStart) hardCollision = true;
            else if(newStart < aEnd + 10 && newEnd > aStart) shadowCollision = true;
        });

        if (hardCollision || shadowCollision) {
            if(!confirm(`ATTENZIONE: Cabina occupata o pulizia in corso in Cabina ${newCab1}. Vuoi forzare l'inserimento?`)) {
                return;
            }
        }

        let appB = null;
        if(isCouple) {
            const newCab2 = parseInt(document.getElementById("aCab2").value) || 2;
            if (!opVal2) return window.showErrorToast("Devi selezionare il SECONDO operatore!");
            if(newCab1 === newCab2) return window.showErrorToast("Non puoi assegnare i gemelli alla stessa cabina!");
            
            let hardCollision2 = false; let shadowCollision2 = false;
            oldAppsCheck.forEach(a => {
                if(a.linkedId === appA.id || parseInt(a.cab) !== newCab2) return;
                const aStart = window.tToM(a.ora); const aEnd = aStart + (parseInt(a.dur) || 30);
                if(newStart < aEnd && newEnd > aStart) hardCollision2 = true;
                else if(newStart < aEnd + 10 && newEnd > aStart) shadowCollision2 = true;
            });

            if (hardCollision2 || shadowCollision2) {
                if(!confirm(`ATTENZIONE: Cabina occupata o pulizia in corso in Cabina ${newCab2}. Vuoi forzare l'inserimento?`)) {
                    return;
                }
            }

            appB = { 
                ...appA, 
                id: "TWIN_" + id, linkedId: id,
                cab: newCab2, op: opVal2,
                price: 0, basePrice: 0, discountValue: 0 
            };
        }

        // --- CONTROLLO CONFLITTO OPERATORE PER INSERIMENTO/MODIFICA ---
        let opCollision1 = null;
        if(opVal) {
            opCollision1 = oldAppsCheck.find(a => {
                if(a.id === appA.id || a.linkedId === appA.id) return false;
                if((a.op || "").toLowerCase() !== opVal.toLowerCase()) return false;
                const aStart = window.tToM(a.ora);
                const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                return (newStart < aEnd && (newEnd + 10) > aStart);
            });
        }
        
        let opCollision2 = null;
        if(isCouple && opVal2) {
            opCollision2 = oldAppsCheck.find(a => {
                if(a.id === appA.id || a.linkedId === appA.id || a.id === appB.id || a.linkedId === appB.id) return false;
                if((a.op || "").toLowerCase() !== opVal2.toLowerCase()) return false;
                const aStart = window.tToM(a.ora);
                const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                return (newStart < aEnd && (newEnd + 10) > aStart);
            });
        }

        if (opCollision1 || opCollision2) {
            const collisionToHandle = opCollision1 || opCollision2;
            const busyOp = opCollision1 ? opVal : opVal2;
            if(window.sysOpenSmartConflictModal) {
                window.sysOpenSmartConflictModal('save', collisionToHandle, busyOp, {
                    appA: appA,
                    appB: appB,
                    selDate: selDate,
                    oldDate: oldDate,
                    oldAppsCheck: oldAppsCheck
                });
            } else {
                window.showErrorToast(`L'operatore ${busyOp} è occupato!`);
            }
            return; 
        }
        // -------------------------------------------------------------

        if(isCouple) {
            window.sysFinalizeSaveCouple(appA, appB, selDate, oldDate);
        } else {
            window.sysFinalizeSaveApp(appA, selDate, oldDate);
        }

    } catch(err) { console.error("ERRORE: ", err); window.showErrorToast("Errore Critico Salvataggio."); }
};

window.sysFinalizeSaveCouple = function(appA, appB, selDate, oldDate) {
    const dbRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}`);
    let updates = {};

    if(oldDate && oldDate !== selDate) { 
        let oldApps = window.normalizeFbArray(window.db.app[oldDate]); 
        oldApps = oldApps.filter(x => x.id !== appA.id && x.id !== appB.id); 
        updates[`app/${oldDate}`] = oldApps;
    }
    
    let apps = window.normalizeFbArray(window.db.app[selDate]);
    if(oldDate === selDate) {
        apps = apps.filter(x => x.id !== appA.id && x.id !== appB.id);
    }
    apps.push(appA);
    apps.push(appB);
    
    window.db.app[selDate] = apps; 
    updates[`app/${selDate}`] = apps;

    dbRoot.update(updates).then(() => { 
        window.sysClosePanelAndNotify("Appuntamento Coppia Salvato!"); 
        if(selDate !== document.getElementById("mainDate").value) { 
            document.getElementById("mainDate").value = selDate; 
            if(typeof window.render === 'function') window.render(); 
        } 
    }).catch(err => window.showErrorToast("Errore di Rete"));
};

window.sysFinalizeSaveApp = function(obj, selDate, oldDate) {
    const dbRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}`);
    let updates = {};

    if(obj.id && oldDate && oldDate !== selDate) { 
        let oldApps = window.normalizeFbArray(window.db.app[oldDate]); 
        oldApps = oldApps.filter(x => x.id !== obj.id && x.linkedId !== obj.id); 
        updates[`app/${oldDate}`] = oldApps;
    }
    
    let apps = window.normalizeFbArray(window.db.app[selDate]);
    if(obj.id && oldDate === selDate) { 
        apps = apps.filter(x => x.linkedId !== obj.id);

        const idx = apps.findIndex(x => x.id === obj.id); 
        if(idx > -1) { 
            if(apps[idx].pagato) obj.pagato = true; 
            if(apps[idx].fromReception) obj.fromReception = true; 
            if(apps[idx].reqId) obj.reqId = apps[idx].reqId; 
            if(apps[idx].privacySigned) obj.privacySigned = apps[idx].privacySigned; 
            if(apps[idx].driveLink) obj.driveLink = apps[idx].driveLink; 
            apps[idx] = obj; 
        } else apps.push(obj); 
    } else apps.push(obj); 
    
    window.db.app[selDate] = apps; 
    updates[`app/${selDate}`] = apps;

    dbRoot.update(updates).then(() => { 
        window.sysClosePanelAndNotify("Agenda Salvata!"); 
        if(selDate !== document.getElementById("mainDate").value) { 
            document.getElementById("mainDate").value = selDate; 
            if(typeof window.render === 'function') window.render(); 
        } 
    }).catch(err => window.showErrorToast("Errore di Rete"));
};

window.sysDelApp = function() { 
    const id = document.getElementById("mId").value; 
    const d = document.getElementById("mainDate").value; 
    if(window.isDayClosed(d)) return window.showErrorToast("⛔ GIORNATA CHIUSA: Impossibile eliminare.");

    const operatorName = localStorage.getItem("tw_user") || "Staff SPA";
    window.sysExecuteDeleteApp("Rimozione Rapida", operatorName, id, d);
    document.getElementById("editActionButtons").style.display = "none";
    window.closeSidebar(null, true);
};

window.sysPromptRejectRequest = function() {};

window.sysPushAuditLog = function(action, details, operatorName) {
    if(!window.twStructId) return;
    firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + window.twStructId + '/audit_logs').push({
        date: new Date().toLocaleString('it-IT'), timestamp: Date.now(), action: action, details: details, operator: operatorName
    });
};

window.sysExecuteDeleteApp = function(motivo, operatorName, appId, d) {
    let apps = window.normalizeFbArray(window.db.app[d]); 
    const appToDel = apps.find(x => x.id === appId); 
    
    let twinToDel = null;
    if(appToDel && appToDel.linkedId) {
        twinToDel = apps.find(x => x.id === appToDel.linkedId);
    }
    
    apps = apps.filter(x => x.id !== appId && x.id !== (appToDel ? appToDel.linkedId : null));
    
    const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + window.twStructId); 
    
    let promises = [dbRefLocal.child('app').child(d).set(apps)];
    
    if(appToDel) { 
        appToDel.deleteReason = motivo; 
        appToDel.date = d; 
        appToDel.deletedAt = new Date().toLocaleString('it-IT'); 
        appToDel.deletedBy = operatorName; 
        promises.push(dbRefLocal.child('deleted_apps').push(appToDel)); 
        
        if(twinToDel) {
            twinToDel.deleteReason = motivo; 
            twinToDel.date = d; 
            twinToDel.deletedAt = new Date().toLocaleString('it-IT'); 
            twinToDel.deletedBy = operatorName + " (Automatico Twin)"; 
            promises.push(dbRefLocal.child('deleted_apps').push(twinToDel)); 
        }

        const priceStr = parseFloat(appToDel.price || 0).toFixed(2);
        const servDetail = `${appToDel.serv||'N.D.'} [${appToDel.dur||30} min - ${priceStr} €]`;
        window.sysPushAuditLog('CANCELLAZIONE', `Cliente: ${appToDel.cog||'N.D.'} | Servizio: ${servDetail} | Motivo: ${motivo}`, operatorName);
    } 
    Promise.all(promises).then(() => { 
        window.sysClosePanelAndNotify(twinToDel ? "Coppia Eliminata." : "Eliminato."); 
        if(d === document.getElementById("mainDate").value) {
            if(typeof window.render === 'function') window.render();
        }
    });
};
