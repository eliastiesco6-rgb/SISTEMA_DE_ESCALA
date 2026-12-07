        // =====================================================================
        // CONTAGEM MENSAL (corrigida) E ESCALA AUTOMÁTICA
        // =====================================================================
        function todosCultosUnicos() {
            const mapa = new Map();
            historicoEscalas.forEach(h => (h.cultos || []).forEach(c => mapa.set(c.id, c)));
            cultos.forEach(c => mapa.set(c.id, c)); // a escala ativa vale mais que a cópia do histórico
            return [...mapa.values()];
        }
        // Conta em quantos CULTOS do mês a pessoa ministra (mesmo que em dois momentos do mesmo culto conta 1).
        function contarVezesNoMes(nome, mesChave) {
            let n = 0;
            todosCultosUnicos().forEach(c => {
                if ((c.data || '').startsWith(mesChave) && (c.momentos || []).some(m => m.ministro === nome)) n++;
            });
            return n;
        }
        function ehConvidadoPuro(nome) {
            return convidados.some(c => c.nome === nome) && !cantores.some(c => c.nome === nome);
        }

        function musicaVazia() { return { musica: '', tom: '', ritmo: '', bpm: '', cifra: '' }; }
        function novoMomento(titulo, ministro) {
            return { id: 'm' + Date.now() + Math.floor(Math.random() * 1000), titulo, ministro: ministro || '', musicas: [musicaVazia()] };
        }

        function gerarEscalaAutomatica() {
            const data = document.getElementById('dataCultoInput').value;
            const tipo = document.getElementById('tipoCultoInput').value.trim() || 'Culto de Domingo';
            if (!data) { aviso('Selecione a data do culto.'); return; }
            if (dataPassada(data)) { aviso('A data do culto já passou. Escolha hoje ou uma data futura.'); return; }
            if (!cantores.length) { aviso('Cadastre cantores oficiais primeiro (aba Banda e Cantores).'); return; }
            if (cultos.length && !confirm('Já existe uma escala no painel. Substituir pela nova?')) return;

            cultos = [];
            const mes = data.slice(0, 7);
            const embaralhar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
            const ordenar = lista => embaralhar([...lista]).sort((x, y) => contarVezesNoMes(x, mes) - contarVezesNoMes(y, mes));

            const nomesCantores = cantores.map(c => c.nome);
            const harpa = ordenar(nomesCantores)[0];
            const candidatosOferta = [
                ...nomesCantores.filter(n => n !== harpa),
                ...convidados.map(c => c.nome).filter(n => !nomesCantores.includes(n) && contarVezesNoMes(n, mes) < 1)
            ];
            const oferta = ordenar(candidatosOferta)[0] || '';

            cultos = [{
                id: Date.now().toString(), data, tipo,
                momentos: [novoMomento('LOUVOR DA HARPA', harpa), novoMomento('LOUVOR DA OFERTA', oferta)]
            }];
            escalaAtivaTitulo = `${fmtData(data)} (${tipo})`;
            salvarTudo();
            renderizarCultos();
            atualizarBalaoEscala();
            aviso(oferta ? 'Escala gerada!' : 'Escala gerada, mas faltou gente para a Oferta. Escolha manualmente.');
        }

        function adicionarCultoManual() {
            const data = document.getElementById('dataCultoInput').value;
            const tipo = document.getElementById('tipoCultoInput').value.trim() || 'Culto de Domingo';
            if (!data) { aviso('Selecione a data do culto.'); return; }
            if (dataPassada(data)) { aviso('A data do culto já passou. Escolha hoje ou uma data futura.'); return; }
            cultos.push({
                id: Date.now().toString(), data, tipo,
                momentos: [novoMomento('LOUVOR DA HARPA', ''), novoMomento('LOUVOR DA OFERTA', '')]
            });
            escalaAtivaTitulo = `${fmtData(data)} (${tipo})`;
            salvarTudo();
            renderizarCultos();
            atualizarBalaoEscala();
        }

        // =====================================================================
        // EDIÇÃO DA ESCALA ATIVA
        // =====================================================================
        function acharCulto(cid) { return cultos.find(c => idSeguro(c.id) === cid); }
        function acharMomento(cid, mid) { const c = acharCulto(cid); return c ? (c.momentos || []).find(m => idSeguro(m.id) === mid) : null; }

        function atualizarCulto(cid, campo, valor) {
            const c = acharCulto(cid);
            if (!c) return;
            c[campo] = valor;
            if (cultos[0] === c) escalaAtivaTitulo = `${fmtData(c.data)} (${c.tipo})`;
            salvarTudo();
            renderizarCultos();
            atualizarBalaoEscala();
        }
        function removerCulto(cid) {
            const c = acharCulto(cid);
            if (!c || !confirm('Remover este culto do painel?')) return;
            cultos = cultos.filter(x => x !== c);
            if (!cultos.length) escalaAtivaTitulo = null;
            salvarTudo();
            renderizarCultos();
            atualizarBalaoEscala();
        }
        function adicionarMomento(cid) {
            const c = acharCulto(cid);
            if (!c) return;
            let titulo = document.getElementById('selMomento_' + cid).value;
            if (titulo === 'OUTRO') {
                titulo = (prompt('Nome do momento (ex: ADORAÇÃO, PÃO E VINHO):') || '').trim().toUpperCase();
                if (!titulo) return;
            }
            c.momentos.push(novoMomento(titulo, ''));
            salvarTudo();
            renderizarCultos();
        }
        function removerMomento(cid, mid) {
            const c = acharCulto(cid), m = acharMomento(cid, mid);
            if (!c || !m || !confirm('Remover o momento "' + m.titulo + '"?')) return;
            c.momentos = c.momentos.filter(x => x !== m);
            salvarTudo();
            renderizarCultos();
        }
        function atualizarTituloMomento(cid, mid, valor) {
            const m = acharMomento(cid, mid);
            if (!m) return;
            m.titulo = valor.trim().toUpperCase() || m.titulo;
            salvarTudo();
            renderizarCultos();
        }
        function atualizarMinistroMomento(cid, mid, ministro) {
            const m = acharMomento(cid, mid);
            if (!m) return;
            m.ministro = ministro;
            salvarTudo();
            renderizarCultos();
        }
        function adicionarMusicaMomento(cid, mid) {
            const m = acharMomento(cid, mid);
            if (!m) return;
            m.musicas.push(musicaVazia());
            salvarTudo();
            renderizarCultos();
        }
        function removerMusicaMomento(cid, mid, idx) {
            const m = acharMomento(cid, mid);
            if (!m) return;
            m.musicas.splice(idx, 1);
            if (!m.musicas.length) m.musicas.push(musicaVazia());
            salvarTudo();
            renderizarCultos();
        }
        // Enquanto digita: só guarda (com atraso) e NÃO redesenha, para o cursor não sumir.
        function atualizarCampoMusica(cid, mid, idx, campo, valor) {
            const m = acharMomento(cid, mid);
            if (!m || !m.musicas[idx]) return;
            m.musicas[idx][campo] = valor;
            if (campo === 'musica' && m.musicas[idx].repId) {
                const r = repertorio.find(x => x.id === m.musicas[idx].repId);
                if (!r || r.nome.toLowerCase() !== valor.trim().toLowerCase()) delete m.musicas[idx].repId;
            }
            agendarSalvar();
        }
        // Ao terminar de escolher o nome: se existir no repertório, preenche tom/ritmo/bpm e liga a cifra.
        function aoEscolherMusica(cid, mid, idx, valor) {
            const m = acharMomento(cid, mid);
            if (!m || !m.musicas[idx]) return;
            const r = repertorio.find(x => x.nome.toLowerCase() === valor.trim().toLowerCase());
            if (r) {
                const mus = m.musicas[idx];
                mus.musica = r.nome;
                mus.repId = r.id;
                if (!mus.tom) mus.tom = r.tom || '';
                if (!mus.ritmo) mus.ritmo = r.ritmo || '';
                if (!mus.bpm) mus.bpm = r.bpm || '';
                salvarTudo();
                renderizarCultos();
            }
        }

        function avisoMinistro(culto, m) {
            if (!m.ministro || !ehConvidadoPuro(m.ministro)) return '';
            if (/harpa/i.test(m.titulo)) return 'Convidado não deve ministrar a Harpa.';
            const vezes = contarVezesNoMes(m.ministro, (culto.data || '').slice(0, 7));
            if (vezes > 1) return `Convidado já está em ${vezes} cultos neste mês (limite: 1).`;
            return '';
        }

        function opcoesMinistro(m) {
            const ehHarpa = /harpa/i.test(m.titulo);
            const nomesC = cantores.map(c => c.nome);
            const nomesV = ehHarpa ? [] : convidados.map(c => c.nome).filter(n => !nomesC.includes(n));
            const extra = (m.ministro && !nomesC.includes(m.ministro) && !nomesV.includes(m.ministro)) ? [m.ministro] : [];
            const op = n => `<option value="${esc(n)}" ${m.ministro === n ? 'selected' : ''}>${esc(n)}</option>`;
            return `<option value="">Selecione o ministro</option>`
                + `<optgroup label="Cantores">${nomesC.map(op).join('')}</optgroup>`
                + (nomesV.length ? `<optgroup label="Convidados">${nomesV.map(op).join('')}</optgroup>` : '')
                + (extra.length ? `<optgroup label="Outros">${extra.map(op).join('')}</optgroup>` : '');
        }

        function atualizarDatalistRep() {
            const dl = document.getElementById('listaMusicasRep');
            if (dl) dl.innerHTML = repertorio.map(r => `<option value="${esc(r.nome)}">`).join('');
        }

        function atualizarBalaoEscala() {
            const balao = document.getElementById('balaoEscalaAtiva');
            if (isEditor() && escalaAtivaTitulo && cultos.length > 0) {
                document.getElementById('textoBalaoEscala').innerText = escalaAtivaTitulo;
                balao.classList.remove('hidden');
            } else {
                balao.classList.add('hidden');
            }
        }
        function fecharBalaoEscala() {
            escalaAtivaTitulo = null;
            document.getElementById('balaoEscalaAtiva').classList.add('hidden');
            agendarSalvar();
        }

        function renderizarCultos() {
            const container = document.getElementById('listaCultos');
            if (!container) return;
            if (!isEditor()) { container.innerHTML = ''; return; }
            if (!cultos.length) {
                container.innerHTML = `<div class="text-center py-12 text-muted-custom text-sm italic">Nenhuma escala no painel. Crie uma nova escala acima ou carregue uma escala salva.</div>`;
                return;
            }
            const opcoesNovoMomento = ['LOUVOR DA HARPA', 'LOUVOR DA OFERTA', 'PÃO E VINHO', 'LOUVOR ESPECIAL', 'ADORAÇÃO', 'OUTRO'];

            const html = cultos.map(culto => {
                const cid = idSeguro(culto.id);
                const momentosHtml = (culto.momentos || []).map(m => {
                    const mid = idSeguro(m.id);
                    const musicasHtml = (m.musicas || []).map((mus, idx) => `
                        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-2">
                            <div class="sm:col-span-4">
                                <input type="text" list="listaMusicasRep" value="${esc(mus.musica)}"
                                    oninput="atualizarCampoMusica('${cid}','${mid}',${idx},'musica',this.value)"
                                    onchange="aoEscolherMusica('${cid}','${mid}',${idx},this.value)"
                                    placeholder="Nome da música" class="w-full input-custom rounded-xl px-4 py-3 text-sm">
                            </div>
                            <div class="sm:col-span-2">
                                <input type="text" value="${esc(mus.tom)}" oninput="atualizarCampoMusica('${cid}','${mid}',${idx},'tom',this.value)" placeholder="Tom" class="w-full input-custom rounded-xl px-4 py-3 text-sm text-center font-bold">
                            </div>
                            <div class="sm:col-span-2">
                                <input type="text" value="${esc(mus.ritmo)}" oninput="atualizarCampoMusica('${cid}','${mid}',${idx},'ritmo',this.value)" placeholder="Ritmo" class="w-full input-custom rounded-xl px-4 py-3 text-sm">
                            </div>
                            <div class="sm:col-span-3">
                                <input type="text" value="${esc(mus.cifra)}" oninput="atualizarCampoMusica('${cid}','${mid}',${idx},'cifra',this.value)" placeholder="Link da cifra (opcional)" class="w-full input-custom rounded-xl px-4 py-3 text-sm">
                            </div>
                            <div class="sm:col-span-1 flex items-center justify-center gap-1">
                                ${mus.repId && repertorio.some(r => r.id === mus.repId) ? `<button onclick="abrirCifraEscala('ativa','${cid}','${mid}',${idx})" class="dynamic-accent p-2" title="Ver cifra do repertório"><i class="fa-solid fa-book-open-reader"></i></button>` : ''}
                                <button onclick="removerMusicaMomento('${cid}','${mid}',${idx})" class="text-rose-400 hover:text-rose-300 p-2" title="Remover música"><i class="fa-solid fa-trash-can"></i></button>
                            </div>
                        </div>`).join('');

                    const alerta = avisoMinistro(culto, m);
                    return `
                        <div class="sub-card p-5 rounded-3xl space-y-4 border border-white/10">
                            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-white/10 pb-4">
                                <div class="flex items-center gap-2 flex-1 min-w-0">
                                    <i class="fa-solid fa-music dynamic-accent"></i>
                                    <input type="text" value="${esc(m.titulo)}" onchange="atualizarTituloMomento('${cid}','${mid}',this.value)" class="bg-transparent font-black dynamic-accent text-base w-full focus:outline-none border-b border-transparent focus:border-white/20">
                                </div>
                                <div class="flex items-center gap-2">
                                    <label class="text-xs font-bold text-muted-custom">Ministro:</label>
                                    <select onchange="atualizarMinistroMomento('${cid}','${mid}',this.value)" class="input-custom rounded-xl px-3 py-2 text-xs font-bold cursor-pointer">${opcoesMinistro(m)}</select>
                                    <button onclick="removerMomento('${cid}','${mid}')" class="text-rose-400 hover:text-rose-300 p-2" title="Remover momento"><i class="fa-solid fa-xmark"></i></button>
                                </div>
                            </div>
                            ${alerta ? `<p class="text-xs font-bold text-amber-400"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${esc(alerta)}</p>` : ''}
                            <div class="space-y-2">${musicasHtml}</div>
                            <div class="pt-2 flex justify-end">
                                <button onclick="adicionarMusicaMomento('${cid}','${mid}')" class="text-xs font-bold dynamic-accent hover:underline flex items-center gap-1.5 py-1 px-3 rounded-lg bg-black/30 border border-white/10">
                                    <i class="fa-solid fa-plus"></i> Adicionar Música
                                </button>
                            </div>
                        </div>`;
                }).join('');

                return `
                    <div class="space-y-4">
                        <div class="sub-card p-4 rounded-2xl flex flex-wrap items-end gap-3 border border-white/10">
                            <div>
                                <label class="block text-xs font-bold text-muted-custom mb-1">Data</label>
                                <input type="date" value="${esc(culto.data)}" onchange="atualizarCulto('${cid}','data',this.value)" class="input-custom rounded-xl px-3 py-2.5 text-sm font-bold">
                            </div>
                            <div class="flex-1 min-w-[180px]">
                                <label class="block text-xs font-bold text-muted-custom mb-1">Tipo do culto</label>
                                <input type="text" value="${esc(culto.tipo)}" onchange="atualizarCulto('${cid}','tipo',this.value)" class="w-full input-custom rounded-xl px-3 py-2.5 text-sm font-bold">
                            </div>
                            <div class="flex items-end gap-2">
                                <select id="selMomento_${cid}" class="input-custom rounded-xl px-3 py-2.5 text-xs font-bold cursor-pointer">
                                    ${opcoesNovoMomento.map(o => `<option value="${o}">${o === 'OUTRO' ? 'Outro...' : o}</option>`).join('')}
                                </select>
                                <button onclick="adicionarMomento('${cid}')" class="btn-secondary-custom text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5"><i class="fa-solid fa-plus"></i> Momento</button>
                            </div>
                            <button onclick="abrirCultoNoPalco('ativa','${cid}')" class="btn-glow text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5" title="Abrir as cifras deste culto em tela cheia"><i class="fa-solid fa-expand"></i> Abrir no palco</button>
                            <button onclick="removerCulto('${cid}')" class="text-rose-400 hover:text-rose-300 px-3 py-2.5 text-xs font-bold" title="Remover culto"><i class="fa-solid fa-trash-can mr-1"></i> Remover culto</button>
                        </div>
                        <div class="space-y-4">${momentosHtml}</div>
                    </div>`;
            }).join('');

            container.innerHTML = html + `
                <div class="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/10">
                    <button onclick="reiniciarEscalaAtual()" class="btn-secondary-custom text-xs font-bold px-6 py-3.5 rounded-xl flex items-center gap-2">
                        <i class="fa-solid fa-rotate-right"></i> Limpar Painel
                    </button>
                    <button onclick="salvarEscalaNoHistorico()" class="btn-glow text-xs font-bold px-8 py-3.5 rounded-xl flex items-center gap-2">
                        <i class="fa-solid fa-cloud-arrow-up"></i> Salvar no Histórico
                    </button>
                </div>`;
        }

        function reiniciarEscalaAtual() {
            if (!confirm('Limpar o painel? (As escalas já salvas no histórico não são apagadas.)')) return;
            cultos = [];
            escalaAtivaTitulo = null;
            salvarTudo();
            renderizarCultos();
            atualizarBalaoEscala();
        }

        // Cada culto vira UMA escala no histórico. Se já existir (mesmo culto), atualiza em vez de duplicar.
        function salvarEscalaNoHistorico() {
            if (!cultos.length) { aviso('Não há escala no painel para salvar.'); return; }
            const hoje = new Date().toLocaleDateString('pt-BR');
            cultos.forEach((culto, i) => {
                const copia = clone(culto);
                const titulo = `${fmtData(copia.data)} (${copia.tipo})`;
                const existente = historicoEscalas.find(h => (h.cultos || []).some(c => c.id === copia.id));
                if (existente) {
                    existente.cultos = existente.cultos.map(c => c.id === copia.id ? copia : c);
                    if (existente.cultos.length === 1) existente.tituloResumo = titulo;
                    existente.banda = clone(bandaFixa);
                    existente.atualizadoEm = hoje;
                } else {
                    historicoEscalas.unshift({ id: 'hist_' + Date.now() + '_' + i, tituloResumo: titulo, dataCriacao: hoje, banda: clone(bandaFixa), cultos: [copia] });
                }
            });
            salvarTudo();
            renderizarHistorico();
            aviso('Escala salva no histórico!');
            mudarAba('historico');
        }

        // =====================================================================
        // HISTÓRICO (ver / carregar / apagar / WhatsApp)
        // =====================================================================
        function dataHist(h) { return (h.cultos && h.cultos[0] && h.cultos[0].data) || ''; }
        function mudarFiltroMes(v) { filtroMesHistorico = v; renderizarHistorico(); }

        function renderizarHistorico() {
            const container = document.getElementById('listaHistoricoDatas');
            const seletor = document.getElementById('filtroMesHistorico');
            if (!container || !seletor) return;

            const meses = [...new Set(historicoEscalas.map(h => dataHist(h).slice(0, 7)).filter(Boolean))].sort().reverse();
            let filtro = filtroMesHistorico;
            if (filtro === null) { const atual = hojeISO().slice(0, 7); filtro = meses.includes(atual) ? atual : 'todos'; }
            if (filtro !== 'todos' && !meses.includes(filtro)) filtro = 'todos';
            seletor.innerHTML = `<option value="todos">Todos os meses</option>` + meses.map(m => `<option value="${m}">${esc(rotuloMes(m))}</option>`).join('');
            seletor.value = filtro;

            let lista = historicoEscalas.filter(h => filtro === 'todos' || dataHist(h).startsWith(filtro));
            lista = [...lista].sort((a, b) => filtro === 'todos' ? dataHist(b).localeCompare(dataHist(a)) : dataHist(a).localeCompare(dataHist(b)));

            if (!lista.length) {
                container.innerHTML = `<div class="col-span-full text-center py-12 text-muted-custom text-sm italic">Nenhuma escala encontrada.</div>`;
                return;
            }
            container.innerHTML = lista.map(h => {
                const c = (h.cultos || [])[0] || {};
                const ministros = [...new Set((h.cultos || []).flatMap(cu => (cu.momentos || []).map(m => m.ministro)).filter(Boolean))];
                const titulo = (h.cultos || []).length > 1 ? h.tituloResumo : (c.tipo || h.tituloResumo);
                const dia = diaSemana(c.data);
                return `
                <div class="sub-card p-5 rounded-2xl flex flex-col justify-between gap-4 border">
                    <div class="space-y-1.5">
                        <span class="text-xs font-mono text-muted-custom">${esc(dia)}${dia ? ' • ' : ''}${esc(fmtData(c.data))}</span>
                        <h3 class="text-sm font-bold dynamic-accent">${esc(titulo)}</h3>
                        <p class="text-xs text-muted-custom">${ministros.length ? 'Ministros: ' + esc(ministros.join(', ')) : 'Ministros não definidos'}</p>
                    </div>
                    <div class="flex justify-between items-center pt-3 border-t border-white/5">
                        <button onclick="verEscalaModal('${idSeguro(h.id)}')" class="btn-glow text-xs px-4 py-2 rounded-xl font-bold flex items-center gap-1.5"><i class="fa-solid fa-eye"></i> Ver Escala</button>
                        ${isEditor() ? `<button onclick="apagarHistorico('${idSeguro(h.id)}')" class="text-rose-400 hover:text-rose-300 text-sm px-2 py-1" title="Apagar"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                    </div>
                </div>`;
            }).join('');
        }

        function linhaMusicaView(mus, hist, culto, m) {
            const rep = mus.repId ? repertorio.find(r => r.id === mus.repId) : null;
            const link = urlSegura(mus.cifra);
            let acoes = '';
            if (rep) acoes += `<button onclick="abrirCifraEscala('${idSeguro(hist.id)}','${idSeguro(culto.id)}','${idSeguro(m.id)}',${(m.musicas || []).indexOf(mus)})" class="btn-glow text-xs px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1"><i class="fa-solid fa-book-open-reader"></i> Cifra</button>`;
            else if (link) acoes += `<a href="${esc(link)}" target="_blank" rel="noopener" class="btn-glow text-xs px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1"><i class="fa-solid fa-link"></i> Cifra</a>`;
            if (rep && urlSegura(rep.youtube)) acoes += ` <a href="${esc(urlSegura(rep.youtube))}" target="_blank" rel="noopener" class="text-rose-400 text-sm px-1"><i class="fa-brands fa-youtube"></i></a>`;
            return `<div class="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-1 text-xs items-center border-b border-white/5 pb-2">
                <div class="sm:col-span-2 font-bold">${esc(mus.musica)}</div>
                <div><span class="text-muted-custom">Tom:</span> <span class="font-bold dynamic-accent">${esc(mus.tom || '-')}</span></div>
                <div><span class="text-muted-custom">Ritmo:</span> ${esc(mus.ritmo || '-')}</div>
                <div><span class="text-muted-custom">BPM:</span> ${esc(mus.bpm || '-')}</div>
                <div class="text-right">${acoes}</div>
            </div>`;
        }

        function verEscalaModal(id) {
            const hist = historicoEscalas.find(h => idSeguro(h.id) === id);
            if (!hist) return;
            escalaModalAtualId = hist.id;
            document.getElementById('modalEscalaTitulo').innerText = hist.tituloResumo;
            document.getElementById('modalEscalaDataCriacao').innerText = `Salvo em: ${hist.dataCriacao}` + (hist.atualizadoEm ? ` • atualizado em ${hist.atualizadoEm}` : '');
            const banda = hist.banda || bandaFixa;

            document.getElementById('modalEscalaConteudo').innerHTML = (hist.cultos || []).map(culto => {
                const bandaHtml = banda.length ? banda.map(b => `<span class="sub-card border text-xs px-3 py-1.5 rounded-xl font-medium inline-flex items-center gap-1.5"><strong class="dynamic-accent">${esc(b.instrumento)}:</strong> ${esc(b.musico)}</span>`).join('') : '<span class="text-xs text-muted-custom">Não informada</span>';
                const momentosHtml = (culto.momentos || []).map(m => {
                    const musicas = (m.musicas || []).filter(x => x.musica && x.musica.trim());
                    return `<div class="sub-card p-4 rounded-2xl space-y-2 border border-white/5">
                        <div class="flex justify-between items-center border-b border-white/5 pb-2 gap-2 flex-wrap">
                            <span class="text-xs font-black uppercase dynamic-accent tracking-wider">${esc(m.titulo)}</span>
                            <span class="text-xs font-bold">Ministro: ${esc(m.ministro || 'Não definido')}</span>
                        </div>
                        <div class="space-y-1 pt-1">${musicas.length ? musicas.map(x => linhaMusicaView(x, hist, culto, m)).join('') : '<span class="text-xs text-muted-custom italic">Músicas ainda não definidas.</span>'}</div>
                    </div>`;
                }).join('');
                return `<div class="sub-card p-5 rounded-2xl space-y-4 border border-white/10">
                    <div class="flex justify-between items-center border-b border-white/10 pb-3 gap-2 flex-wrap">
                        <span class="text-xs font-black uppercase px-3 py-1 rounded-xl border" style="background-color: var(--accent-glow); color: var(--accent-color); border-color: var(--accent-color);">${esc(culto.tipo)}</span>
                        <div class="flex items-center gap-3 flex-wrap">
                            <span class="text-xs font-mono text-muted-custom">${esc(diaSemana(culto.data))} • ${esc(fmtData(culto.data))}</span>
                            <button onclick="abrirCultoNoPalco('${idSeguro(hist.id)}','${idSeguro(culto.id)}')" class="btn-glow text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5" title="Abrir as cifras deste culto em tela cheia"><i class="fa-solid fa-expand"></i> Abrir no palco</button>
                        </div>
                    </div>
                    <div><span class="text-xs font-bold text-muted-custom uppercase tracking-wider block mb-2">Banda:</span><div class="flex flex-wrap gap-2">${bandaHtml}</div></div>
                    <div class="space-y-2.5"><span class="text-xs font-bold text-muted-custom uppercase tracking-wider block">Momentos:</span>${momentosHtml}</div>
                </div>`;
            }).join('');

            setHidden('btnModalCarregarEscala', !isEditor());
            document.getElementById('modalVisualizarEscala').classList.remove('hidden');
        }
        function fecharModalEscala() { document.getElementById('modalVisualizarEscala').classList.add('hidden'); }

        function carregarEscalaNoPainel() {
            if (!isEditor()) return;
            const hist = historicoEscalas.find(h => h.id === escalaModalAtualId);
            if (!hist) return;
            if (cultos.length && !confirm('Isso substitui o que está no painel agora. Continuar?')) return;
            cultos = clone(hist.cultos || []);
            escalaAtivaTitulo = hist.tituloResumo;
            salvarTudo();
            fecharModalEscala();
            renderizarCultos();
            atualizarBalaoEscala();
            mudarAba('escala');
            aviso('Escala carregada no painel. Depois de editar, clique em "Salvar no Histórico".');
        }

        function apagarHistorico(id) {
            if (!isEditor() || !confirm('Deseja apagar esta escala salva?')) return;
            historicoEscalas = historicoEscalas.filter(h => idSeguro(h.id) !== id);
            salvarTudo();
            renderizarHistorico();
        }

        function enviarEscalaWhatsApp() {
            const hist = historicoEscalas.find(h => h.id === escalaModalAtualId);
            if (!hist) return;
            const banda = hist.banda || bandaFixa;
            let txt = '';
            (hist.cultos || []).forEach(c => {
                txt += `*${c.tipo}* - ${diaSemana(c.data)}, ${fmtData(c.data)}\n`;
                if (banda.length) txt += `Banda: ${banda.map(b => b.instrumento + ' (' + b.musico + ')').join(', ')}\n`;
                (c.momentos || []).forEach(m => {
                    txt += `\n*${m.titulo}* - Ministro: ${m.ministro || 'a definir'}\n`;
                    (m.musicas || []).filter(x => x.musica && x.musica.trim()).forEach((x, i) => {
                        const det = [x.tom ? 'Tom ' + x.tom : '', x.ritmo || ''].filter(Boolean).join(', ');
                        txt += `${i + 1}. ${x.musica}${det ? ' (' + det + ')' : ''}\n`;
                    });
                });
                txt += '\n';
            });
            window.open('https://wa.me/?text=' + encodeURIComponent(txt.trim()), '_blank', 'noopener');
        }

