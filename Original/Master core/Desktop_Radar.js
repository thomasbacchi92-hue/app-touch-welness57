/* master core/Desktop_Radar.js - Motore di Ricerca e Spostamento Rapido (Desktop) */

window.sysOpenSearchEngine = function(isMove) {
    window.searchContextAppId = isMove ? document.getElementById("mId").value : null;
    if(isMove) window.closeSidebar(null, true);
    
    const dEl = document.getElementById("aDate");
    const sDate = document.getElementById("sDate");
    if(dEl && dEl.value && sDate) {
        sDate.value = dEl.value;
    }

    const selOp = document.getElementById("sOpSearch");
    if(selOp) {
        selOp.innerHTML = '<option value="">Qualsiasi</option>';
        Object.values(window.allUsersData).forEach(u => {
            const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
            if(String(u.structureId) === String(window.twStructId) && !isGhost) {
                selOp.innerHTML += `<option value="${u.nick}">${u.name} ${u.surname||''} (${u.nick})</option>`;
            }
        });
    }

    document.getElementById('searchEngineModal').style.display = 'flex';
};

window.sysExecuteSearch = function() {
    const d = document.getElementById('sDate').value;
    const dur = parseInt(document.getElementById('sDur').value) || 30;
    const reqOp = document.getElementById('sOpSearch').value;
    const reqGen = document.getElementById('sGender').value;
    const startH = document.getElementById('sTimeStart').value;
    const endH = document.getElementById('sTimeEnd').value;

    if(!d || !startH || !endH) { window.showToast("Compila data e orari."); return; }

    const sMin = window.tToM(startH);
    const eMin = window.tToM(endH);
    
    // FIX: CALCOLO REALE CABINE ATTIVE (Non più 5 di default)
    let activeCabins = [];
    if (window.db.settings && window.db.settings.cabine_config) {
        let config = Array.isArray(window.db.settings.cabine_config) ? window.db.settings.cabine_config : Object.values(window.db.settings.cabine_config);
        config.forEach((cab, idx) => {
            if (cab.attiva !== false && cab.attiva !== "false") {
                activeCabins.push({ id: idx + 1, data: cab });
            }
        });
    } else {
        const num = (window.db.settings && window.db.settings.cabine) ? parseInt(window.db.settings.cabine) : 2;
        for(let i=1; i<=num; i++) activeCabins.push({ id: i, data: { attiva: true, start: "10:00", end: "20:00" } });
    }
    if(activeCabins.length === 0) activeCabins = [{ id: 1, data: { attiva: true } }, { id: 2, data: { attiva: true } }];

    let dayApps = window.normalizeFbArray(window.db.app[d]);
    let freeSlots = [];
    
    let availableOps = Object.values(window.allUsersData).filter(u => {
        const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
        if(String(u.structureId) !== String(window.twStructId) || isGhost) return false;
        if(reqOp && u.nick !== reqOp) return false;
        if(reqGen && u.gender !== reqGen && u.sesso !== reqGen) return false;
        return true;
    });

    activeCabins.forEach(cabObj => {
        let c = cabObj.id;
        let cStart = window.tToM(cabObj.data.orari ? cabObj.data.orari.start : "10:00");
        let cEnd = window.tToM(cabObj.data.orari ? cabObj.data.orari.end : "20:00");

        for(let t = sMin; t <= (eMin - dur); t += 15) {
            if (t < cStart || (t + dur) > cEnd) continue; 
            
            let collision = dayApps.some(a => {
                if(parseInt(a.cab) !== c) return false;
                const aStart = window.tToM(a.ora);
                const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                return (t < aEnd && (t + dur) > aStart);
            });
            
            if(!collision) {
                let validOpsForSlot = availableOps.filter(op => {
                    return !dayApps.some(a => {
                        if((a.op || '').toLowerCase() !== op.nick.toLowerCase()) return false;
                        const aStart = window.tToM(a.ora);
                        const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                        return (t < aEnd && (t + dur) > aStart);
                    });
                });

                if(validOpsForSlot.length > 0) {
                    freeSlots.push({ time: window.mToT(t), cab: c, ops: validOpsForSlot });
                }
            }
        }
    });

    const resBox = document.getElementById('searchResults');
    resBox.innerHTML = "";

    if(freeSlots.length === 0) {
        resBox.innerHTML = `<div style="text-align:center; padding:50px; color:var(--red);">
            <i class="material-icons-round" style="font-size:48px; opacity:0.5; margin-bottom:10px;">search_off</i>
            <h3>Nessuno slot trovato</h3>
            <p style="font-size:13px;">Prova a cambiare operatore, orario o durata.</p>
        </div>`;
        return;
    }

    let grouped = {};
    freeSlots.forEach(s => {
        if(!grouped[s.time]) grouped[s.time] = [];
        grouped[s.time].push(s);
    });

    Object.keys(grouped).sort().forEach(time => {
        let row = document.createElement('div');
        row.style.cssText = "background:var(--bg-body); border:1px solid var(--border-line); border-radius:12px; padding:15px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; transition:0.2s;";
        
        let cabinsInfo = grouped[time].map(x => `Cabina ${x.cab}`).join(" - ");
        let opAvailCount = grouped[time][0].ops.length;

        row.innerHTML = `
            <div style="display:flex; align-items:center; gap:15px;">
                <div style="background:var(--accent); color:#000; width:50px; height:50px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:16px; box-shadow:0 4px 10px rgba(0,0,0,0.2);">
                    ${time}
                </div>
                <div>
                    <div style="font-weight:bold; font-size:14px; color:var(--text-main); margin-bottom:4px;">Disponibile</div>
                    <div style="font-size:11px; color:var(--text-muted);">
                        <span style="display:inline-block; margin-right:10px;"><i class="material-icons-round" style="font-size:12px; vertical-align:middle; color:var(--gold);">meeting_room</i> ${cabinsInfo}</span>
                        <span><i class="material-icons-round" style="font-size:12px; vertical-align:middle; color:var(--green);">person</i> ${opAvailCount} Op. Liberi</span>
                    </div>
                </div>
            </div>
            <button class="btn-save" style="width:auto; margin:0; padding:10px 20px; font-size:12px;" onclick="sysAssignFoundSlot('${d}', '${time}', '${encodeURIComponent(JSON.stringify(grouped[time]))}')">SCEGLI</button>
        `;
        resBox.appendChild(row);
    });
};

window.sysAssignFoundSlot = function(date, time, groupDataRaw) {
    let groupData = JSON.parse(decodeURIComponent(groupDataRaw));
    const listUI = document.getElementById('cabinChoiceList');
    if(!listUI) return;
    
    listUI.innerHTML = "";
    document.getElementById('cabinChoiceTimeLabel').innerText = `Appuntamenti liberi alle ore ${time}`;
    
    groupData.forEach((slot, index) => {
        let opsNames = slot.ops.map(o => o.nick).join(", ");
        listUI.innerHTML += `
            <div style="background:var(--bg-body); border:1px solid var(--border-line); border-radius:10px; padding:10px 15px; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <b style="color:var(--text-main); font-size:14px;">Cabina ${slot.cab}</b><br>
                    <span style="color:var(--text-muted); font-size:10px;">Op: ${opsNames}</span>
                </div>
                <label style="cursor:pointer;">
                    <input type="radio" name="radarCabRadio" value="${slot.cab}" style="accent-color:var(--accent); width:18px; height:18px;" ${index===0 ? 'checked' : ''}>
                </label>
            </div>
        `;
    });
    
    window.tempAssignTime = time;
    window.tempAssignDate = date;
    document.getElementById('cabinChoiceModal').style.display = 'flex';
};

window.sysConfirmCabinAndSearch = function() {
    const time = window.tempAssignTime;
    const date = window.tempAssignDate;
    
    let selectedCab = null;
    let radios = document.getElementsByName("radarCabRadio");
    for(let i=0; i<radios.length; i++) { if(radios[i].checked) { selectedCab = radios[i].value; break; } }
    if(!selectedCab) return window.showToast("Seleziona una cabina.");

    document.getElementById('cabinChoiceModal').style.display = 'none';
    document.getElementById('searchEngineModal').style.display = 'none';

    if(window.searchContextAppId) {
        const appId = window.searchContextAppId;
        const appRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app/${date}`);
        appRoot.once('value').then(snap => {
            let apps = window.normalizeFbArray(snap.val());
            const idx = apps.findIndex(x => x.id === appId);
            if(idx > -1) {
                apps[idx].ora = time;
                apps[idx].cab = parseInt(selectedCab);
                appRoot.set(apps).then(() => {
                    window.showToast("Spostamento Rapido Eseguito!");
                    if(typeof window.render === 'function') window.render();
                    window.searchContextAppId = null;
                });
            }
        });
    } else {
        if(document.getElementById("mainDate").value !== date) {
            document.getElementById("mainDate").value = date;
            window.sysUpdateFakeDate();
            if(typeof window.render === 'function') window.render();
        }
        window.sysOpenSlot(time, selectedCab);
    }
};