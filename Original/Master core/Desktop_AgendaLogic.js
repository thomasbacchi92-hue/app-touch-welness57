/* master core/Desktop_AgendaLogic.js - Motore Grafico, Zoom e Drag & Drop (Desktop) */

window.tToM = function(t) { 
    if(!t || typeof t !== 'string') return 0; 
    const p = t.split(':'); 
    return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); 
};

window.mToT = function(m) { 
    const h = Math.floor(m/60); 
    const mm = m%60; 
    return `${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`; 
};

window.getSlots = function() { 
    let s = []; 
    for(let i=10*60; i<=20*60; i+=10) s.push(window.mToT(i)); 
    return s; 
};

window.sysFixTwinData = function(app) {
    if(app.isCouple && !app.linkedId) {
        return { ...app, linkedId: "RECOVERED_" + app.id };
    }
    return app;
};

window.normalizeFbArray = function(data) {
    if (!data) return [];
    let arr = Array.isArray(data) ? data : Object.values(data);
    return arr.map(app => window.sysFixTwinData(app));
};

window.sysWatchServiceChange = function() {
    const srvName = document.getElementById('aServ').value;
    const coupleFields = document.getElementById('coupleFields');
    const isCoupleInput = document.getElementById('aIsCouple');
    
    if(window.db && window.db.servizi) {
        const srvList = Array.isArray(window.db.servizi) ? window.db.servizi : Object.values(window.db.servizi);
        const srvData = srvList.find(s => s && s.nome === srvName);
        
        if(srvData && (srvData.isCouple === true || srvData.isCouple === "true")) {
            if(coupleFields) coupleFields.style.display = 'block';
            if(isCoupleInput) isCoupleInput.value = "true";
        } else {
            if(coupleFields) coupleFields.style.display = 'none';
            if(isCoupleInput) isCoupleInput.value = "false";
        }
    }
};

window.render = function() {
    try {
        const grid = document.getElementById("mainGrid"); if(!grid || grid.style.display === 'none') return;
        const selCab2 = document.getElementById("aCab2");
        
        if(typeof window.sysPopulateOperators === 'function') window.sysPopulateOperators();
        
        const d = document.getElementById("mainDate").value; if(!d) return;
        const slots = window.getSlots();
        let dayApps = window.normalizeFbArray(window.db.app[d]);
        let dayReqs = window.normalizeFbArray(window.db.requests[d]);

        if(window.isDayClosed(d)) {
            document.getElementById("mainDateControls").style.border = "2px solid var(--red)";
            document.getElementById("mainDateControls").style.boxShadow = "0 0 10px rgba(239, 68, 68, 0.4)";
            document.getElementById("mainDateControls").title = "Giornata Chiusa dal Manager - Modifiche disabilitate";
        } else {
            document.getElementById("mainDateControls").style.border = "1px solid var(--border-line)";
            document.getElementById("mainDateControls").style.boxShadow = "none";
            document.getElementById("mainDateControls").title = "";
        }

        let cabineConfig = [];
        if(window.db.settings && window.db.settings.cabine_config) {
            cabineConfig = Array.isArray(window.db.settings.cabine_config) ? window.db.settings.cabine_config : Object.values(window.db.settings.cabine_config);
        } else if(window.db.settings && window.db.settings.cabine) {
            const num = parseInt(window.db.settings.cabine) || 2;
            for(let i=0; i<num; i++) cabineConfig.push({ attiva: true, nome: `Cabina ${i+1}`, start: "10:00", end: "20:00" });
        } else {
            cabineConfig = [{ attiva: true, nome: "Cabina 1", start: "10:00", end: "20:00" }, { attiva: true, nome: "Cabina 2", start: "10:00", end: "20:00" }];
        }

        if(selCab2) {
            const currentCab2 = selCab2.value; selCab2.innerHTML = '<option value="">-- Selez. Cabina 2 --</option>';
            cabineConfig.forEach((cab, index) => {
                if(cab.attiva !== false) selCab2.innerHTML += `<option value="${index+1}">${cab.nome || ('Cabina ' + (index+1))}</option>`;
            });
            if(currentCab2) selCab2.value = currentCab2;
        }

        let h = "";
        cabineConfig.forEach((cab, index) => {
            const cabNum = index + 1;
            if(cab.attiva === false) return; 
            
            const startM = window.tToM(cab.orari ? cab.orari.start : "10:00");
            const endM = window.tToM(cab.orari ? cab.orari.end : "20:00");

            h += `<div class="colonna"><div class="col-head">${cab.nome || ('CABINA ' + cabNum)}</div>`;
            
            slots.forEach(s => {
                const sMin = window.tToM(s);
                const slotAttrs = `data-ora="${s}" data-cab="${cabNum}" ondragover="sysAllowDrop(event)" ondragleave="sysDragLeave(event)" ondrop="sysDrop(event)"`;
                
                if(sMin < startM || sMin >= endM) {
                    h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot cabina-chiusa-bg" style="background: repeating-linear-gradient(45deg, rgba(0,0,0,0.05), rgba(0,0,0,0.05) 10px, transparent 10px, transparent 20px); cursor:not-allowed;" title="Fuori Servizio"></div></div>`;
                    return; 
                }

                const startApp = dayApps.find(x => {
                    const xM = window.tToM(x.ora);
                    return parseInt(x.cab) === cabNum && xM >= sMin && xM < (sMin + 10);
                });
                
                const busyApp = dayApps.find(x => {
                    const start = window.tToM(x.ora); const end = start + (parseInt(x.dur) || 30);
                    return parseInt(x.cab) === cabNum && sMin >= start && sMin < end && !startApp; 
                });

                const cleaningApp = dayApps.find(x => {
                    const start = window.tToM(x.ora); const end = start + (parseInt(x.dur) || 30);
                    return parseInt(x.cab) === cabNum && sMin >= end && sMin < (end + 10) && !startApp && !busyApp; 
                });

                const startReq = dayReqs.find(x => {
                    if(x.status !== 'pending') return false;
                    const xM = window.tToM(x.ora);
                    return parseInt(x.cab) === cabNum && xM >= sMin && xM < (sMin + 10);
                });
                
                const busyReq = dayReqs.find(x => { 
                    if(x.status !== 'pending') return false; 
                    const start = window.tToM(x.ora); const end = start + (parseInt(x.dur) || 30); 
                    return parseInt(x.cab) === cabNum && sMin >= start && sMin < end && !startReq; 
                });
                
                if(startApp) {
                    let isEseg = startApp.pagato ? "pagato-style" : (startApp.eseguito ? "eseguito-style" : "");
                    const exactDur = parseInt(startApp.dur) || 30;
                    
                    const hCss = `height: calc(${(exactDur / 10) * 100}% - 4px); top: 2px; padding: 0; display: flex; flex-direction: column; overflow: hidden;`;
                    
                    let noteHtml = startApp.note ? `<div class="app-note-preview"><i class="material-icons-round" style="font-size:10px; vertical-align:middle">chat</i> ${startApp.note}</div>` : '';
                    let safeName = (startApp.cog || 'N.D.').replace(/'/g, "\\'");
                    
                    let coupleClass = startApp.isCouple ? "couple-style" : "";
                    let twinClass = (startApp.isCouple && startApp.price == 0) ? "is-twin" : "";
                    let priceText = (startApp.isCouple && startApp.price == 0) ? "GEMELLO" : `${startApp.price || 0}€`;
                    let coupleIcon = startApp.isCouple ? `<i class="material-icons-round" style="font-size:12px; vertical-align:middle; margin-right:3px;">people</i>` : '';
                    let dragAttr = startApp.isCouple ? "" : `draggable="true" ondragstart="sysDragStart(event, '${startApp.id}')" ondragend="sysDragEnd(event)"`;
                    
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})">
                            <div class="app-base ${isEseg} ${coupleClass} ${twinClass}" style="${hCss}" ${dragAttr} onclick="event.stopPropagation(); window.sysOpenEdit('${startApp.id}')">
                                
                                <div style="height: 100%; padding: 6px 10px; display: flex; justify-content: space-between; align-items: flex-start; width: 100%; box-sizing: border-box; overflow:hidden;">
                                    <div class="app-info-col">
                                        <b style="cursor:pointer; pointer-events:auto;" onclick="event.stopPropagation(); window.sysOpenCustomerProfile(event, '${safeName}')">${coupleIcon}Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                        <span style="font-size:11px; margin-bottom:2px; opacity:0.9;">${startApp.serv || '-'} (${exactDur} min - ${priceText})</span>
                                        <span style="font-size:10px; font-weight:bold; color:var(--gold);">OP: ${startApp.op || '-'}</span>
                                        ${noteHtml}
                                    </div>
                                    <button class="btn-quick-eseg" onclick="event.stopPropagation(); window.sysToggleEseguitoAgenda(event, '${d}', '${startApp.id}')"><i class="material-icons-round">check</i></button>
                                </div>

                            </div>
                          </div></div>`;
                } else if(busyApp) { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})">
                              <div class="app-busy" data-id="${busyApp.id}" onclick="event.stopPropagation(); window.sysOpenEdit('${busyApp.id}')"></div>
                          </div></div>`;
                } else if(cleaningApp) {
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})">
                              <div class="app-cleaning" data-id="${cleaningApp.id}" style="width:calc(100% - 6px); height:calc(100% - 4px); left:3px; top:2px; position:absolute; border: 2px dashed rgba(239, 68, 68, 0.6); background: rgba(239, 68, 68, 0.05); border-radius:6px; pointer-events: none; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight:bold; color: var(--red); opacity: 0.9; box-sizing:border-box;">
                                  <i class="material-icons-round" style="font-size:14px; margin-right:5px;">cleaning_services</i> PULIZIA
                              </div>
                          </div></div>`;
                } else if(startReq) {
                    const exactDurReq = parseInt(startReq.dur) || 30; 
                    const hCssReq = `height: calc(${(exactDurReq / 10) * 100}% - 4px); top: 2px;`;
                    let noteHtml = startReq.note ? `<div class="app-note-preview"><i class="material-icons-round" style="font-size:10px; vertical-align:middle">chat</i> ${startReq.note}</div>` : '';
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})">
                              <div class="app-base req-style" style="${hCssReq}" onclick="event.stopPropagation(); window.sysOpenRequestSidebar('${startReq.id}')">
                                <div class="app-info-col">
                                    <b><i class="material-icons-round" style="font-size:12px">notifications_active</i> RICHIESTA SPA</b>
                                    <span style="font-size:11px; margin-bottom:2px; opacity:0.9;">Cam ${startReq.cam || '?'} - ${startReq.cog || 'Ospite'}</span>
                                    <span style="font-size:10px; font-weight:bold;">${startReq.serv || '-'} (${startReq.dur||30} min)</span>
                                    ${noteHtml}
                                </div>
                            </div>
                          </div></div>`;
                } else if(busyReq) { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})">
                              <div class="app-busy req-busy" data-id="${busyReq.id}" onclick="event.stopPropagation(); window.sysOpenRequestSidebar('${busyReq.id}')"></div>
                          </div></div>`;
                } else { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="event.stopPropagation(); window.sysOpenSlot('${s}', ${cabNum})"></div>
                          </div>`; 
                }
            });
            h += `</div>`;
        });
        
        grid.innerHTML = h;
        if(window.sysApplyZoom) window.sysApplyZoom();
    } catch(err) {
        console.error("Errore nel render della griglia: ", err);
    }
};

window.sysSetZoom = function(offset) {
    const slider = document.getElementById('gridZoom');
    if(!slider) return;
    let val = parseInt(slider.value) + offset;
    if(val < 50) val = 50;
    if(val > 150) val = 150;
    slider.value = val;
    window.sysApplyZoom();
};

window.sysApplyZoom = function() {
    const slider = document.getElementById('gridZoom');
    if(!slider) return;
    const scale = parseInt(slider.value) / 100;
    const baseHeight = 60; // Ottimizzato per 10 minuti
    const newHeight = Math.floor(baseHeight * scale);
    
    let styleEl = document.getElementById('dynamicZoomStyle');
    if(!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'dynamicZoomStyle';
        document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `.time-row { height: ${newHeight}px !important; }`;
};

window.sysDragStart = function(e, appId) { 
    window.isDraggingApp = true;
    window.draggedAppId = appId; 
    e.dataTransfer.setData("text/plain", appId); 
    
    const ghost = document.createElement('div');
    ghost.className = 'dragging-ghost-mini';
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 20, 20);
    setTimeout(() => ghost.remove(), 1);

    setTimeout(() => {
        if(e.target) {
            e.target.classList.add('dragging');
            e.target.style.opacity = "0.01";
            e.target.style.pointerEvents = "none";
        }
    }, 10);
};

window.sysDragEnd = function(e) {
    window.isDraggingApp = false;
    window.draggedAppId = null;
    if(e.target) {
        e.target.classList.remove('dragging');
        e.target.style.opacity = "1";
        e.target.style.pointerEvents = "auto";
    }
    document.querySelectorAll('.slot').forEach(s => s.classList.remove('drag-over'));
};

window.sysAllowDrop = function(e) { 
    const slot = e.target.closest('.slot');
    if(!slot) return;

    const busyEl = slot.querySelector('.app-busy');
    if(busyEl && busyEl.getAttribute('data-id') !== window.draggedAppId) return; 
    if(slot.querySelector('.cabina-chiusa-bg')) return;

    e.preventDefault(); 
    slot.classList.add('drag-over'); 
};

window.sysDragLeave = function(e) { 
    const slot = e.target.closest('.slot');
    if(slot) slot.classList.remove('drag-over'); 
};

window.sysDrop = function(e) { 
    e.preventDefault(); 
    window.isDraggingApp = false;
    document.querySelectorAll('.slot').forEach(s => s.classList.remove('drag-over'));

    const slot = e.target.closest('.slot'); 
    if(!slot) return;

    const appId = e.dataTransfer.getData("text/plain") || window.draggedAppId; 
    if(!appId) return;

    const busyEl = slot.querySelector('.app-busy');
    if(busyEl && busyEl.getAttribute('data-id') !== appId) return;
    if(slot.querySelector('.cabina-chiusa-bg')) return;
    
    const newOra = slot.getAttribute('data-ora');
    const newCab = slot.getAttribute('data-cab');

    if(newOra && newCab) {
        window.sysMoveAppointment(appId, newOra, newCab); 
    }
};

window.sysMoveAppointment = function(appId, newOra, newCab) {
    const d = document.getElementById("mainDate").value; 
    if(!d || !window.twStructId) return;
    if(window.isDayClosed(d)) return window.showErrorToast("⛔ GIORNATA CHIUSA: Impossibile spostare appuntamenti.");

    const appRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app`);
    
    appRoot.child(d).once('value').then(snap => {
        let apps = window.normalizeFbArray(snap.val());

        const idx = apps.findIndex(x => x.id === appId);
        if(idx > -1) {
            const appToMove = apps[idx];
            const oldOra = appToMove.ora;
            
            if(appToMove.isCouple) return window.showErrorToast("Spostamento rapido disabilitato per massaggi di coppia. Usa il pannello MODIFICA.");

            if(appToMove.ora === newOra && String(appToMove.cab) === String(newCab)) return; 
            
            const startMin = window.tToM(newOra); 
            const appDur = parseInt(appToMove.dur) || 30; 
            const endMin = startMin + appDur;
            
            let hardCollision = false;
            let shadowCollision = false;

            apps.forEach(a => { 
                if(a.id === appId || parseInt(a.cab) !== parseInt(newCab)) return; 
                const aStart = window.tToM(a.ora); 
                const aEnd = aStart + (parseInt(a.dur) || 30); 
                if(startMin < aEnd && endMin > aStart) hardCollision = true; 
                else if(startMin < aEnd + 10 && endMin > aStart) shadowCollision = true;
            });

            if(hardCollision || shadowCollision) { 
                if(!confirm("ATTENZIONE: Cabina occupata o pulizia in corso. Vuoi forzare l'inserimento in questa cabina?")) {
                    if(typeof window.render === 'function') window.render();
                    return; 
                }
            }

            // --- CONTROLLO CONFLITTO OPERATORE ---
            let opCollision = null;
            if (appToMove.op && appToMove.op !== '-' && appToMove.op !== '') {
                opCollision = apps.find(a => {
                    if (a.id === appId || a.linkedId === appId) return false;
                    if ((a.op || "").toLowerCase() !== appToMove.op.toLowerCase()) return false;
                    const aStart = window.tToM(a.ora);
                    const aEnd = aStart + (parseInt(a.dur) || 30) + 10;
                    return (startMin < aEnd && (endMin + 10) > aStart);
                });
            }

            if (opCollision) {
                if(window.sysOpenSmartConflictModal) {
                    window.sysOpenSmartConflictModal('move', opCollision, appToMove.op, {
                        appsArray: apps,
                        appToMove: appToMove,
                        newOra: newOra,
                        newCab: newCab,
                        date: d
                    });
                } else {
                    window.showErrorToast("Operatore Occupato!");
                    if(typeof window.render === 'function') window.render();
                }
                return; 
            }
            // ------------------------------------

            apps[idx].ora = newOra; 
            apps[idx].cab = parseInt(newCab);
            
            appRoot.child(d).set(apps).then(() => { 
                window.showToast("Spostamento eseguito con successo!"); 
                const operatorName = localStorage.getItem("tw_user") || "Staff SPA";
                const priceStr = parseFloat(appToMove.price || 0).toFixed(2);
                const servDetail = `${appToMove.serv||'N.D.'} [${appToMove.dur||30} min - ${priceStr} €]`;
                if(typeof window.sysPushAuditLog === 'function') window.sysPushAuditLog('SPOSTAMENTO RAPIDO', `Cliente: ${appToMove.cog||'N.D.'} | Servizio: ${servDetail} | Da ${oldOra} a ${newOra} | Cabina ${newCab}`, operatorName);
            });
        }
    });
};
