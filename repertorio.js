        // =====================================================================
        // REPERTÓRIO / CIFRAS
        // =====================================================================
        function popularCapotraste(idSelect, textoZero) {
            const s = document.getElementById(idSelect);
            s.innerHTML = `<option value="0">${textoZero}</option>` + [1,2,3,4,5,6,7].map(n => `<option value="${n}">${n}ª casa</option>`).join('');
        }

        function salvarNovaMusicaRepertorio(e) {
            e.preventDefault();
            if (!isEditor()) return;
            const nome = document.getElementById('repNome').value.trim();
            const artista = document.getElementById('repArtista').value.trim();
            const tom = document.getElementById('repTom').value.trim();
            if (!nome || !artista || !tom) return;
            if (nomeExiste(repertorio, nome)) { aviso('Já existe uma música com esse nome no repertório.'); return; }
            if (!bpmValido(document.getElementById('repBpm').value)) { aviso('BPM inválido. Use um valor entre 40 e 240 (ou deixe em branco).'); return; }
            repertorio.push({
                id: 'rep_' + Date.now(), nome, artista, tom,
                capotraste: parseInt(document.getElementById('repCapotraste').value) || 0,
                ritmo: document.getElementById('repRitmo').value.trim(),
                bpm: document.getElementById('repBpm').value.trim(),
                youtube: urlSegura(document.getElementById('repYoutube').value),
                cifra: document.getElementById('repCifra').value.trim()
            });
            ['repNome', 'repArtista', 'repTom', 'repBpm', 'repYoutube', 'repCifra', 'repRitmo'].forEach(id => document.getElementById(id).value = '');
            document.getElementById('repCapotraste').value = '0';
            salvarTudo();
            renderizarListaCifras();
            atualizarDatalistRep();
            aviso('Música salva no repertório!');
            mudarAba('listacifras');
        }

        function abrirModalEditarCifra(id) {
            const m = repertorio.find(r => r.id === id);
            if (!m || !isEditor()) return;
            document.getElementById('editId').value = m.id;
            document.getElementById('editNome').value = m.nome;
            document.getElementById('editArtista').value = m.artista;
            document.getElementById('editTom').value = m.tom;
            document.getElementById('editCapotraste').value = m.capotraste || 0;
            document.getElementById('editRitmo').value = m.ritmo || '';
            document.getElementById('editBpm').value = m.bpm || '';
            document.getElementById('editYoutube').value = m.youtube || '';
            document.getElementById('editCifra').value = m.cifra || '';
            document.getElementById('modalEditarCifra').classList.remove('hidden');
        }
        function fecharModalEditarCifra() { document.getElementById('modalEditarCifra').classList.add('hidden'); }

        function salvarEdicaoCifra(e) {
            e.preventDefault();
            const m = repertorio.find(r => r.id === document.getElementById('editId').value);
            if (!m || !isEditor()) return;
            m.nome = document.getElementById('editNome').value.trim();
            m.artista = document.getElementById('editArtista').value.trim();
            m.tom = document.getElementById('editTom').value.trim();
            m.capotraste = parseInt(document.getElementById('editCapotraste').value) || 0;
            m.ritmo = document.getElementById('editRitmo').value.trim();
            m.bpm = document.getElementById('editBpm').value.trim();
            m.youtube = urlSegura(document.getElementById('editYoutube').value);
            m.cifra = document.getElementById('editCifra').value.trim();
            if (repertorio.some(r => r.id !== m.id && (r.nome || '').trim().toLowerCase() === m.nome.toLowerCase())) { aviso('Já existe outra música com esse nome no repertório.'); return; }
            if (!bpmValido(document.getElementById('editBpm').value)) { aviso('BPM inválido. Use um valor entre 40 e 240 (ou deixe em branco).'); return; }
            salvarTudo();
            renderizarListaCifras();
            atualizarDatalistRep();
            fecharModalEditarCifra();
            aviso('Música atualizada!');
        }

        function apagarMusicaRepertorio(id) {
            if (!isEditor() || !confirm('Deseja apagar esta música do repertório?')) return;
            repertorio = repertorio.filter(r => r.id !== id);
            salvarTudo();
            renderizarListaCifras();
            atualizarDatalistRep();
        }

        function renderizarListaCifras() {
            const container = document.getElementById('tabelaListaCifras');
            if (!container) return;
            const termo = document.getElementById('inputPesquisaRepertorio').value.toLowerCase();
            const filtradas = repertorio.filter(r => (r.nome || '').toLowerCase().includes(termo) || (r.artista || '').toLowerCase().includes(termo));
            if (!filtradas.length) {
                container.innerHTML = `<div class="col-span-full text-center py-12 text-muted-custom text-sm italic">Nenhuma música encontrada.</div>`;
                return;
            }
            container.innerHTML = filtradas.map(r => `
                <div class="sub-card p-5 rounded-2xl flex flex-col justify-between gap-4 border">
                    <div class="space-y-1">
                        <div class="flex justify-between items-start">
                            <span class="text-xs font-bold px-2.5 py-0.5 rounded-lg border font-mono" style="background-color: var(--accent-glow); color: var(--accent-color); border-color: var(--accent-color);">Tom: ${esc(r.tom)}${r.capotraste ? ` (Capo ${r.capotraste}ª)` : ''}</span>
                            ${isEditor() ? `<div class="flex items-center gap-1">
                                <button onclick="abrirModalEditarCifra('${idSeguro(r.id)}')" class="text-amber-400 hover:text-amber-300 text-xs p-1" title="Editar"><i class="fa-solid fa-pen"></i></button>
                                <button onclick="apagarMusicaRepertorio('${idSeguro(r.id)}')" class="text-rose-400 hover:text-rose-300 text-xs p-1" title="Apagar"><i class="fa-solid fa-trash-can"></i></button>
                            </div>` : ''}
                        </div>
                        <h3 class="text-base font-bold pt-1">${esc(r.nome)}</h3>
                        <p class="text-xs text-muted-custom">${esc(r.artista)}${r.bpm ? ' • ' + esc(r.bpm) + ' bpm' : ''}</p>
                    </div>
                    <div class="pt-2 border-t border-white/5 flex items-center justify-between">
                        <button onclick="verCifraModal('${idSeguro(r.id)}')" class="btn-glow text-xs px-4 py-2 rounded-xl font-bold flex items-center gap-1.5"><i class="fa-solid fa-book-open-reader"></i> Ver Cifra</button>
                        ${urlSegura(r.youtube) ? `<a href="${esc(urlSegura(r.youtube))}" target="_blank" rel="noopener" class="text-rose-400 hover:text-rose-300 text-sm font-bold flex items-center gap-1"><i class="fa-brands fa-youtube"></i></a>` : ''}
                    </div>
                </div>`).join('');
        }

        // ---------- Transposição e formatação (só mexe em linhas de acordes, nunca na letra) ----------
        const RX_ACORDE = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|°|\+)?\d*(?:(?:sus|add|maj|dim|aug)\d*|\([^)\s]*\))*(?:\/[A-G][#b]?)?$/;

        function separarRotulo(linha) {
            const m = linha.match(/^(\s*\[[^\]]*\]\s*)(.*)$/);
            return m ? [m[1], m[2]] : ['', linha];
        }
        function ehLinhaAcordes(linha) {
            const resto = separarRotulo(linha)[1];
            const tokens = resto.trim().split(/\s+/).filter(Boolean);
            if (!tokens.length) return false;
            let achou = false;
            for (const t of tokens) {
                if (RX_ACORDE.test(t)) achou = true;
                else if (!/^[|\-–—.:()x×\d]+$/i.test(t)) return false;
            }
            return achou;
        }
        function transporNotaStr(nota, semitons) {
            if (!nota) return '';
            const m = nota.trim().match(/^([A-Ga-g])([#b]?)(.*)$/);
            if (!m) return nota;
            const raiz = m[1].toUpperCase() + m[2];
            let idx = escalaNotas.indexOf(raiz);
            if (idx < 0) idx = escalaBemol.indexOf(raiz);
            if (idx < 0) return nota;
            const novo = (((idx + semitons) % 12) + 12) % 12;
            return (m[2] === 'b' ? escalaBemol : escalaNotas)[novo] + m[3];
        }
        function transporAcorde(token, semitons) {
            return token.split('/').map(p => transporNotaStr(p, semitons)).join('/');
        }
        function formatarCifraHTML(texto, semitons) {
            return texto.split('\n').map(linha => {
                if (!ehLinhaAcordes(linha)) return esc(linha);
                const [rotulo, resto] = separarRotulo(linha);
                const corpo = resto.replace(/(\S+)(\s*)/g, (m, tok, espaco) => {
                    if (!RX_ACORDE.test(tok)) return esc(tok) + espaco;
                    const novo = semitons ? transporAcorde(tok, semitons) : tok;
                    const diff = novo.length - tok.length;
                    const nEsp = espaco.length ? Math.max(1, espaco.length - diff) : 0; // mantém o alinhamento com a letra
                    return `<span class="chord">${esc(novo)}</span>` + ' '.repeat(nEsp);
                });
                return esc(rotulo) + corpo;
            }).join('\n');
        }
        function coletarAcordes(texto, semitons) {
            const set = new Set();
            texto.split('\n').forEach(l => {
                if (!ehLinhaAcordes(l)) return;
                separarRotulo(l)[1].trim().split(/\s+/).forEach(t => { if (RX_ACORDE.test(t)) set.add(semitons ? transporAcorde(t, semitons) : t); });
            });
            return [...set].slice(0, 16);
        }

        // ---------- Diagramas de acordes (violão) ----------
        // Cada lista: casas das cordas 6 → 1 (-1 = não toca, 0 = solta)
        const ACORDES_ABERTOS = {
            'C':[-1,3,2,0,1,0], 'D':[-1,-1,0,2,3,2], 'E':[0,2,2,1,0,0], 'G':[3,2,0,0,0,3], 'A':[-1,0,2,2,2,0],
            'Am':[-1,0,2,2,1,0], 'Dm':[-1,-1,0,2,3,1], 'Em':[0,2,2,0,0,0],
            'C7':[-1,3,2,3,1,0], 'D7':[-1,-1,0,2,1,2], 'E7':[0,2,0,1,0,0], 'G7':[3,2,0,0,0,1], 'A7':[-1,0,2,0,2,0], 'B7':[-1,2,1,2,0,2],
            'Am7':[-1,0,2,0,1,0], 'Dm7':[-1,-1,0,2,1,1], 'Em7':[0,2,0,0,0,0],
            'Cmaj7':[-1,3,2,0,0,0], 'Dmaj7':[-1,-1,0,2,2,2], 'Gmaj7':[3,2,0,0,0,2], 'Amaj7':[-1,0,2,1,2,0], 'Fmaj7':[-1,-1,3,2,1,0],
            'Dsus4':[-1,-1,0,2,3,3], 'Asus4':[-1,0,2,2,3,0], 'Esus4':[0,2,2,2,0,0]
        };
        const FORMAS_E = { '':[0,2,2,1,0,0], 'm':[0,2,2,0,0,0], '7':[0,2,0,1,0,0], 'm7':[0,2,0,0,0,0], 'maj7':[0,2,1,1,0,0], 'sus4':[0,2,2,2,0,0] };
        const FORMAS_A = { '':[-1,0,2,2,2,0], 'm':[-1,0,2,2,1,0], '7':[-1,0,2,0,2,0], 'm7':[-1,0,2,0,1,0], 'maj7':[-1,0,2,1,2,0], 'sus4':[-1,0,2,2,3,0] };

        function obterDiagrama(acorde) {
            const m = acorde.split('/')[0].match(/^([A-G][#b]?)(.*)$/);
            if (!m) return null;
            let idx = escalaNotas.indexOf(m[1]);
            if (idx < 0) idx = escalaBemol.indexOf(m[1]);
            if (idx < 0) return null;
            let suf = m[2];
            if (suf === 'M7') suf = 'maj7';
            if (suf === 'min') suf = 'm';
            const chave = escalaNotas[idx] + suf;
            if (ACORDES_ABERTOS[chave]) return ACORDES_ABERTOS[chave];
            const opcoes = [];
            if (FORMAS_E[suf]) opcoes.push({ f: (idx - 4 + 12) % 12, t: FORMAS_E[suf] });
            if (FORMAS_A[suf]) opcoes.push({ f: (idx - 9 + 12) % 12, t: FORMAS_A[suf] });
            if (!opcoes.length) return null;
            opcoes.sort((a, b) => a.f - b.f);
            const { f, t } = opcoes[0];
            return t.map(x => x < 0 ? -1 : x + f);
        }

        function svgDiagrama(frets) {
            const usados = frets.filter(x => x > 0);
            const min = usados.length ? Math.min(...usados) : 1;
            const max = usados.length ? Math.max(...usados) : 1;
            const base = max <= 4 ? 1 : min;
            const x0 = 12, dx = 8, y0 = 18, dy = 12;
            let s = `<svg viewBox="0 0 64 84" width="64" height="84" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1">`;
            for (let i = 0; i <= 5; i++) s += `<line x1="${x0}" y1="${y0 + i * dy}" x2="${x0 + 5 * dx}" y2="${y0 + i * dy}"/>`;
            for (let i = 0; i < 6; i++) s += `<line x1="${x0 + i * dx}" y1="${y0}" x2="${x0 + i * dx}" y2="${y0 + 5 * dy}"/>`;
            if (base === 1) s += `<rect x="${x0}" y="${y0 - 2}" width="${5 * dx}" height="3" fill="currentColor" stroke="none"/>`;
            else s += `<text x="${x0 + 5 * dx + 4}" y="${y0 + 9}" font-size="8" fill="currentColor" stroke="none">${base}ª</text>`;
            frets.forEach((f, i) => {
                const x = x0 + i * dx;
                if (f < 0) s += `<text x="${x - 3}" y="${y0 - 5}" font-size="8" fill="currentColor" stroke="none">x</text>`;
                else if (f === 0) s += `<circle cx="${x}" cy="${y0 - 7}" r="2.5"/>`;
                else s += `<circle cx="${x}" cy="${y0 + (f - base) * dy + dy / 2}" r="3.4" style="fill:var(--accent-color);stroke:none"/>`;
            });
            return s + `</svg>`;
        }

        function gerarDiagramasAcordes(texto) {
            const container = document.getElementById('containerDiagramas');
            const acordes = coletarAcordes(texto, 0);
            if (!acordes.length) { container.innerHTML = `<span class="text-xs text-muted-custom italic">Nenhum acorde detectado.</span>`; return; }
            container.innerHTML = acordes.map(a => {
                const d = obterDiagrama(a);
                return `<div class="diagrama-acorde bg-black/40 p-2 rounded-xl border border-white/10 flex flex-col items-center gap-0.5">
                    <span class="font-bold text-xs dynamic-accent">${esc(a)}</span>
                    ${d ? svgDiagrama(d) : '<span class="text-[10px] text-muted-custom py-6 px-2">sem diagrama</span>'}
                </div>`;
            }).join('');
        }

        function verCifraModal(id, opcoes) {
            const m = repertorio.find(r => r.id === id);
            if (!m) return;
            const modalCifra = document.getElementById('modalVisualizarCifra');
            const jaAberto = !modalCifra.classList.contains('hidden');
            musicaAtualEmExibicao = m;
            // Aberta pela escala: já abre no tom que você definiu para aquele culto.
            tomAtualTransposicao = (opcoes && opcoes.tom) ? semitonsEntre(m.tom || 'C', opcoes.tom) : 0;
            capoAtualModal = m.capotraste || 0;
            document.getElementById('selectModalCapo').value = capoAtualModal;
            atualizarExibicaoModalCifra();
            document.getElementById('modalVisualizarCifra').classList.remove('hidden');
            document.getElementById('corpoModalCifra').scrollTop = 0;
            if (!jaAberto) aplicarPalco(lerLS('igreja_palco_v1', false));
            solicitarWakeLock();
            if (!(opcoes && opcoes.setlist)) setlistAtual = null;
            atualizarBarraSetlist();
        }
        function fecharModalCifra() {
            pararRolagem();
            liberarWakeLock();
            setlistAtual = null;
            fecharListaSetlist();
            atualizarBarraSetlist();
            document.getElementById('modalVisualizarCifra').classList.add('hidden');
        }
        function mudarCapotrasteModal(v) { capoAtualModal = parseInt(v); atualizarExibicaoModalCifra(); }
        function transporTom(delta) { tomAtualTransposicao += delta; atualizarExibicaoModalCifra(); }

        function atualizarExibicaoModalCifra() {
            const m = musicaAtualEmExibicao;
            if (!m) return;
            const tomBase = m.tom || 'C';
            const tomReal = transporNotaStr(tomBase, capoAtualModal + tomAtualTransposicao);

            document.getElementById('modalNomeMusica').innerText = m.nome;
            document.getElementById('modalArtistaMusica').innerText = `por ${m.artista}`;
            let badge = `Tom: ${tomReal}`;
            if (capoAtualModal > 0) badge += ` (forma de ${transporNotaStr(tomBase, tomAtualTransposicao)})`;
            document.getElementById('modalTomBadge').innerText = badge;

            const capoBadge = document.getElementById('modalCapoBadge');
            if (capoAtualModal > 0) { capoBadge.innerText = `Capotraste: ${capoAtualModal}ª casa`; capoBadge.classList.remove('hidden'); }
            else capoBadge.classList.add('hidden');
            document.getElementById('displayTomAtual').innerText = tomReal;

            const secaoBatidas = document.getElementById('secaoBatidas');
            if (m.ritmo || m.bpm) {
                secaoBatidas.classList.remove('hidden');
                document.getElementById('modalBpmDisplay').innerText = m.bpm ? `• ${m.bpm} bpm` : '';
                document.getElementById('modalBatidaSetas').innerText = m.ritmo || '';
            } else secaoBatidas.classList.add('hidden');

            const yt = urlSegura(m.youtube);
            setHidden('modalYoutubeContainer', !yt);
            if (yt) document.getElementById('modalLinkYoutube').href = yt;

            const cifra = m.cifra || 'Nenhuma cifra cadastrada.';
            document.getElementById('modalTextoCifra').innerHTML = formatarCifraHTML(cifra, tomAtualTransposicao);
            gerarDiagramasAcordes(m.cifra ? formatarCifraTransposta(cifra) : '');
        }
        // Texto puro (sem HTML) já transposto, só para detectar os acordes dos diagramas.
        function formatarCifraTransposta(cifra) {
            return cifra.split('\n').map(l => {
                if (!ehLinhaAcordes(l)) return l;
                const [rot, resto] = separarRotulo(l);
                return rot + resto.replace(/\S+/g, t => RX_ACORDE.test(t) ? transporAcorde(t, tomAtualTransposicao) : t);
            }).join('\n');
        }

        function toggleRolagem() { rolandoAtivo ? pararRolagem() : iniciarRolagem(); }
        function iniciarRolagem() {
            if (velocidadeRolagem <= 0) return;
            rolandoAtivo = true;
            document.getElementById('textoBtnRolagem').innerText = 'Pausar';
            document.getElementById('iconePlayRolagem').className = 'fa-solid fa-pause text-xs';
            const corpo = document.getElementById('corpoModalCifra');
            acumuloPixelRolagem = 0;
            intervaloRolagem = setInterval(() => {
                acumuloPixelRolagem += velocidadeRolagem * 0.4;
                if (acumuloPixelRolagem >= 1) {
                    const px = Math.floor(acumuloPixelRolagem);
                    corpo.scrollTop += px;
                    acumuloPixelRolagem -= px;
                }
                if (corpo.scrollTop + corpo.clientHeight >= corpo.scrollHeight - 2) pararRolagem();
            }, 30);
        }
        function pararRolagem() {
            rolandoAtivo = false;
            const t = document.getElementById('textoBtnRolagem'), i = document.getElementById('iconePlayRolagem');
            if (t) t.innerText = 'Iniciar';
            if (i) i.className = 'fa-solid fa-play text-xs';
            if (intervaloRolagem) { clearInterval(intervaloRolagem); intervaloRolagem = null; }
        }
        function ajustarVelocidadeRolagem(delta) {
            velocidadeRolagem = Math.max(0.1, Math.min(5.0, Number((velocidadeRolagem + delta).toFixed(1))));
            document.getElementById('displayVelocidade').innerText = velocidadeRolagem.toFixed(1) + 'x';
        }

