        // =====================================================================
        // MODO PALCO, TAMANHO DA LETRA E TELA SEMPRE LIGADA
        // =====================================================================
        let fonteCifra = parseInt(localStorage.getItem('igreja_cifra_fs_v1'), 10) || 14;
        let wakeLock = null;

        function aplicarFonteCifra() {
            fonteCifra = Math.max(10, Math.min(44, fonteCifra));
            document.documentElement.style.setProperty('--cifra-fs', fonteCifra + 'px');
            const d = document.getElementById('displayFonteCifra');
            if (d) d.innerText = fonteCifra;
            try { localStorage.setItem('igreja_cifra_fs_v1', String(fonteCifra)); } catch (e) {}
        }
        function mudarFonteCifra(delta) { fonteCifra += delta; aplicarFonteCifra(); }

        function aplicarPalco(ligado, persistir = true) {
            const modal = document.getElementById('modalVisualizarCifra');
            if (!modal) return;
            modal.classList.toggle('palco', !!ligado);
            const t = document.getElementById('textoBtnPalco'), i = document.getElementById('iconePalco');
            if (t) t.innerText = ligado ? 'Sair do Palco' : 'Palco';
            if (i) i.className = 'fa-solid ' + (ligado ? 'fa-compress' : 'fa-expand') + ' text-xs';
            if (persistir) { try { localStorage.setItem('igreja_palco_v1', JSON.stringify(!!ligado)); } catch (e) {} }
        }
        function alternarPalco() {
            aplicarPalco(!document.getElementById('modalVisualizarCifra').classList.contains('palco'));
        }

        function cifraAberta() {
            const m = document.getElementById('modalVisualizarCifra');
            return !!m && !m.classList.contains('hidden');
        }
        async function solicitarWakeLock() {
            try {
                if (!('wakeLock' in navigator) || wakeLock) return;
                wakeLock = await navigator.wakeLock.request('screen');
                wakeLock.addEventListener('release', () => { wakeLock = null; });
            } catch (e) { /* navegador sem suporte ou economia de bateria: segue sem */ }
        }
        function liberarWakeLock() {
            if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
        }
        // O navegador solta a tela ligada quando você troca de app; pede de novo ao voltar.
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && cifraAberta()) solicitarWakeLock();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && menuAberto()) { fecharMenu(); return; }
            if (!cifraAberta()) return;
            if (e.key === 'Escape') { fecharModalCifra(); return; }
            // Setas ← → (teclado ou pedal Bluetooth de virar página) trocam de música no culto.
            if (setlistAtual && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
                const tag = ((document.activeElement || {}).tagName || '').toUpperCase();
                if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
                e.preventDefault();
                irSetlist(e.key === 'ArrowRight' ? 1 : -1);
            }
        });


        // =====================================================================
        // MÚSICAS DO CULTO: navegar de uma cifra para a próxima
        // =====================================================================
        let setlistAtual = null; // { lista:[{repId,nome,tom,mid,idx}], i, semCifra:[], titulo }

        function indiceNota(s) {
            const m = String(s || '').trim().match(/^([A-Ga-g])([#b]?)/);
            if (!m) return -1;
            const raiz = m[1].toUpperCase() + m[2];
            let i = escalaNotas.indexOf(raiz);
            if (i < 0) i = escalaBemol.indexOf(raiz);
            return i;
        }
        // Meios-tons de "de" até "para" (-5 a +6). Tom que não dá para ler: não transpõe.
        function semitonsEntre(de, para) {
            const a = indiceNota(de), b = indiceNota(para);
            if (a < 0 || b < 0) return 0;
            let d = (((b - a) % 12) + 12) % 12;
            if (d > 6) d -= 12;
            return d;
        }

        function cultoPorFonte(fonte, cid) {
            const lista = fonte === 'ativa' ? cultos : ((historicoEscalas.find(h => idSeguro(h.id) === fonte) || {}).cultos || []);
            return lista.find(c => idSeguro(c.id) === cid) || null;
        }
        function montarSetlist(culto) {
            const lista = [], semCifra = [];
            (culto.momentos || []).forEach(m => (m.musicas || []).forEach((mus, idx) => {
                if (!mus.musica || !mus.musica.trim()) return;
                const rep = mus.repId ? repertorio.find(r => r.id === mus.repId) : null;
                if (rep) lista.push({ repId: rep.id, nome: rep.nome, tom: (mus.tom || '').trim(), mid: m.id, idx });
                else semCifra.push(mus.musica.trim());
            }));
            return { lista, semCifra, titulo: culto.tipo || 'Culto', i: 0 };
        }
        function mostrarItemSetlist() {
            const it = setlistAtual.lista[setlistAtual.i];
            verCifraModal(it.repId, { setlist: true, tom: it.tom });
        }
        function abrirCifraEscala(fonte, cid, mid, idx) {
            const culto = cultoPorFonte(fonte, cid);
            if (!culto) return;
            const sl = montarSetlist(culto);
            const pos = sl.lista.findIndex(x => idSeguro(x.mid) === mid && x.idx === idx);
            if (pos < 0) return;
            sl.i = pos;
            setlistAtual = sl;
            mostrarItemSetlist();
        }
        function abrirCultoNoPalco(fonte, cid) {
            const culto = cultoPorFonte(fonte, cid);
            if (!culto) return;
            const sl = montarSetlist(culto);
            if (!sl.lista.length) { aviso('Nenhuma música deste culto está ligada a uma cifra do repertório.'); return; }
            setlistAtual = sl;
            mostrarItemSetlist();
            aplicarPalco(true, false); // só nesta abertura: não muda sua preferência salva
        }
        function irSetlist(delta) {
            if (!setlistAtual) return;
            const n = setlistAtual.i + delta;
            if (n < 0 || n >= setlistAtual.lista.length) return;
            setlistAtual.i = n;
            pararRolagem();
            fecharListaSetlist();
            mostrarItemSetlist();
        }
        function irParaSetlist(k) {
            if (!setlistAtual || k < 0 || k >= setlistAtual.lista.length) return;
            setlistAtual.i = k;
            pararRolagem();
            fecharListaSetlist();
            mostrarItemSetlist();
        }
        function alternarListaSetlist() {
            const l = document.getElementById('listaSetlist');
            if (l) l.classList.toggle('hidden');
        }
        function fecharListaSetlist() {
            const l = document.getElementById('listaSetlist');
            if (l) l.classList.add('hidden');
        }
        function atualizarBarraSetlist() {
            const barra = document.getElementById('barraSetlist');
            if (!barra) return;
            if (!setlistAtual) { barra.classList.add('hidden'); return; }
            const { lista, i, semCifra, titulo } = setlistAtual;
            barra.classList.remove('hidden');
            document.getElementById('rotuloSetlist').innerText = `${i + 1} de ${lista.length} · ${lista[i].nome}`;
            const ant = document.getElementById('btnSetlistAnterior'), prox = document.getElementById('btnSetlistProxima');
            ant.disabled = i === 0; ant.style.opacity = i === 0 ? '0.4' : '1';
            prox.disabled = i === lista.length - 1; prox.style.opacity = i === lista.length - 1 ? '0.4' : '1';
            document.getElementById('listaSetlist').innerHTML =
                `<div class="text-[11px] font-bold uppercase tracking-wider text-muted-custom px-2 pt-1">${esc(titulo)}</div>` +
                lista.map((x, k) => `<button type="button" onclick="irParaSetlist(${k})" class="w-full text-left px-3 py-2 rounded-lg text-xs font-bold flex justify-between gap-2 ${k === i ? 'dynamic-accent bg-white/10' : 'hover:bg-white/5'}"><span class="truncate">${k + 1}. ${esc(x.nome)}</span><span class="text-muted-custom">${esc(x.tom || '')}</span></button>`).join('') +
                (semCifra.length ? `<div class="text-[11px] text-muted-custom italic px-2 pb-1">Sem cifra no repertório: ${esc(semCifra.join(', '))}</div>` : '');
        }

        // =====================================================================
        // PWA: instalar no celular e abrir offline
        // =====================================================================
        let promptInstalacao = null;
        const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
        const jaInstalado = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        function mostrarBotaoInstalar(mostrar) {
            document.querySelectorAll('.btn-instalar').forEach(b => b.classList.toggle('hidden', !mostrar));
        }
        window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalacao = e; mostrarBotaoInstalar(true); });
        window.addEventListener('appinstalled', () => { promptInstalacao = null; mostrarBotaoInstalar(false); aviso('App instalado!'); });
        async function instalarApp() {
            if (promptInstalacao) {
                promptInstalacao.prompt();
                try { await promptInstalacao.userChoice; } catch (e) {}
                promptInstalacao = null;
                mostrarBotaoInstalar(false);
            } else {
                aviso('No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início".');
            }
        }
        if (ehIOS && !jaInstalado) mostrarBotaoInstalar(true);
        if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker não registrado:', err));
            });
        }

        // =====================================================================
        // INICIALIZAÇÃO
        // =====================================================================
        function init() {
            const opcoesTema = TEMAS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
            document.getElementById('selectBg').innerHTML = opcoesTema;
            document.getElementById('selectBg2').innerHTML = opcoesTema;
            document.getElementById('selectBgMenu').innerHTML = opcoesTema;
            popularCapotraste('repCapotraste', 'Sem capotraste');
            popularCapotraste('editCapotraste', 'Sem capotraste');
            popularCapotraste('selectModalCapo', 'Sem capo');

            mudarFundo(localStorage.getItem('igreja_theme_bg_v28') || 'preto');
            document.getElementById('dataCultoInput').value = hojeISO();
            document.getElementById('tipoCultoInput').value = 'Culto de Domingo';

            aplicarFonteCifra();
            aplicarModoUI();
            renderTudo();
            iniciarNuvem();
        }
        init();
    