        // =====================================================================
        // CONFIGURAÇÃO
        // =====================================================================
        // Estrutura em coleções: cada música, escala, pessoa e culto é um documento próprio.
        // Repertório e histórico são públicos; banda, cantores, convidados e cultos são privados.
        // Os documentos antigos são mantidos como reserva durante a migração.
        const DOC_PUBLICO_LEGADO = ["sistema", "publico"];
        const DOC_PRIVADO_LEGADO = ["sistema", "dados_igreja"];
        const DOC_CONFIG = ["sistema", "configuracao"];
        const LINK_PUBLICO_BASE = "https://eliastiesco6-rgb.github.io/SISTEMA_DE_ESCALA/";

        const params = new URLSearchParams(window.location.search);
        const modoPublico = params.get('modo') === 'publico';   // link da banda/pastor: nunca edita
        const modoLocal = window.location.protocol === 'file:'; // arquivo aberto no PC: sem nuvem

        const TEMAS = [['preto','Preto Estelar'],['crimson','Crimson Noir'],['midnight','Midnight Blue'],['lime','Verde Lima'],['orange','Laranja Vibrante'],['neon','Neon Pulse'],['pink','Rosa Sofisticado'],['branco','Claro / Branco']];
        const ABAS = ['escala','historico','repertorio','listacifras','pessoas','convidados'];
        const ABAS_LIDER = ['escala','repertorio','pessoas','convidados'];
        const CLASSE_ABA = 'px-5 py-3.5 rounded-2xl text-sm font-extrabold flex items-center gap-2';

        const escalaNotas = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
        const escalaBemol = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];

        // =====================================================================
        // ESTADO
        // =====================================================================
        function lerLS(chave, padrao) {
            try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; }
        }
        const cache = lerLS('igreja_cache_v29', null) || {
            bandaFixa: lerLS('igreja_banda_v28', []),
            cantores: lerLS('igreja_cantores_v28', []),
            convidados: lerLS('igreja_convidados_v28', []),
            repertorio: lerLS('igreja_repertorio_v28', []),
            cultos: lerLS('igreja_cultos_v28', []),
            historicoEscalas: lerLS('igreja_historico_v28', []),
            escalaAtivaTitulo: localStorage.getItem('igreja_escala_ativa_titulo_v28') || null
        };

        let bandaFixa = cache.bandaFixa || [];
        let cantores = cache.cantores || [];
        let convidados = cache.convidados || [];
        let repertorio = cache.repertorio || [];
        let cultos = cache.cultos || [];
        let historicoEscalas = cache.historicoEscalas || [];
        let escalaAtivaTitulo = cache.escalaAtivaTitulo || null;

        let usuario = null;             // usuário logado no Firebase
        let colecoesCarregadas = {}, colecoesDoServidor = {};
        let snapshotsColecoes = {}, ultimosDocs = {}, baseLocalDocs = {};
        let configCarregada = false, configDoServidor = false, configAtual = null, ultimoConfig = null;
        let legadoPublico = { carregado: false, doServidor: false, existe: false, raw: null };
        let legadoPrivado = { carregado: false, doServidor: false, existe: false, raw: null };
        let syncPublicoLiberado = false, syncPrivadoLiberado = false;
        let estruturaMigrada = false, migracaoEmAndamento = false, marcandoLegado = false;
        let publicoConectado = false, privadoConectado = false, unsubsPrivados = [];
        let saveTimer = null;
        let renderPendente = false;
        let abaAtual = null;
        let ultimoEditor = null;
        let filtroMesHistorico = null;
        let escalaModalAtualId = null;

        let musicaAtualEmExibicao = null;
        let tomAtualTransposicao = 0;
        let capoAtualModal = 0;
        let intervaloRolagem = null;
        let velocidadeRolagem = 0.5;
        let acumuloPixelRolagem = 0;
        let rolandoAtivo = false;

        // =====================================================================
        // UTILITÁRIOS
        // =====================================================================
        function esc(s) {
            return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        }
        function idSeguro(s) { return String(s ?? '').replace(/[^\w-]/g, ''); }
        function urlSegura(u) {
            try { const x = new URL(String(u || '').trim()); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : ''; } catch (e) { return ''; }
        }
        function clone(o) { return JSON.parse(JSON.stringify(o)); }
        function hojeISO() {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        function fmtData(iso) { return iso ? iso.split('-').reverse().join('/') : ''; }
        function diaSemana(iso) {
            if (!iso) return '';
            return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' });
        }
        function rotuloMes(chave) {
            const [a, m] = chave.split('-');
            const t = new Date(Date.UTC(+a, +m - 1, 1, 12)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
            return t.charAt(0).toUpperCase() + t.slice(1);
        }
        function setHidden(id, ocultar) {
            const el = document.getElementById(id);
            if (el) el.classList.toggle('hidden', !!ocultar);
        }
        let toastTimer = null;
        function aviso(msg) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.classList.remove('hidden');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => t.classList.add('hidden'), 3500);
        }
        const CORES_STATUS = { emerald: 'text-emerald-400', amber: 'text-amber-400', rose: 'text-rose-400' };
        function setStatus(txt, cor = 'emerald') {
            const el = document.getElementById('statusSalvar');
            if (!el) return;
            el.textContent = txt;
            el.className = (CORES_STATUS[cor] || '') + ' font-mono';
        }

        function isEditor() {
            if (modoPublico) return false;
            if (modoLocal) return true;
            return !!usuario;
        }

        // =====================================================================
        // PERSISTÊNCIA: cache local + nuvem (Firestore)
        // =====================================================================
        const COLECOES = {
            repertorio: { publica: true, prefixo: 'rep', get: () => repertorio, set: v => { repertorio = v; } },
            historicoEscalas: { publica: true, prefixo: 'hist', get: () => historicoEscalas, set: v => { historicoEscalas = v; } },
            bandaFixa: { publica: false, prefixo: 'banda', get: () => bandaFixa, set: v => { bandaFixa = v; } },
            cantores: { publica: false, prefixo: 'cantor', get: () => cantores, set: v => { cantores = v; } },
            convidados: { publica: false, prefixo: 'convidado', get: () => convidados, set: v => { convidados = v; } },
            cultos: { publica: false, prefixo: 'culto', get: () => cultos, set: v => { cultos = v; } }
        };
        Object.keys(COLECOES).forEach(nome => {
            colecoesCarregadas[nome] = false;
            colecoesDoServidor[nome] = false;
            snapshotsColecoes[nome] = [];
            ultimosDocs[nome] = new Map();
            baseLocalDocs[nome] = new Map();
        });

        function dadosAtuais() {
            return clone({ bandaFixa, cantores, convidados, repertorio, cultos, historicoEscalas, escalaAtivaTitulo });
        }
        function salvarCache() {
            try { localStorage.setItem('igreja_cache_v29', JSON.stringify(dadosAtuais())); } catch (e) { console.warn('Cache local cheio ou bloqueado', e); }
        }

        function agendarSalvar() {
            if (!isEditor()) return;
            setStatus('Alterações pendentes...', 'amber');
            clearTimeout(saveTimer);
            saveTimer = setTimeout(salvarTudo, 700);
        }

        // Também avisa quando o servidor confirma o que o cache já mostrava.
        const OPCOES_SNAP = { includeMetadataChanges: true };

        function podeLerPrivado() { return !modoLocal && !modoPublico && !!usuario; }
        function colecoesPublicasCarregadas() {
            return colecoesCarregadas.repertorio && colecoesCarregadas.historicoEscalas && legadoPublico.carregado;
        }
        function colecoesPrivadasCarregadas() {
            return ['bandaFixa', 'cantores', 'convidados', 'cultos'].every(nome => colecoesCarregadas[nome])
                && configCarregada && legadoPrivado.carregado;
        }
        function nuvemPronta() {
            if (!colecoesPublicasCarregadas()) return false;
            if (!podeLerPrivado()) return true;
            return syncPublicoLiberado && syncPrivadoLiberado && colecoesPrivadasCarregadas();
        }
        function tudoDoServidor() {
            return Object.keys(COLECOES).every(nome => colecoesDoServidor[nome])
                && configDoServidor && legadoPublico.doServidor && legadoPrivado.doServidor;
        }

        function idDocumentoValido(id) {
            return /^[A-Za-z0-9_-]+$/.test(String(id || '')) && !/^__.*__$/.test(String(id));
        }
        function normalizarIdsLista(lista, prefixo) {
            const vistos = new Set();
            return (Array.isArray(lista) ? lista : []).filter(item => item && typeof item === 'object').map((item, i) => {
                let id = String(item.id || '');
                if (!idDocumentoValido(id) || vistos.has(id)) {
                    id = prefixo + '_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000000);
                    item.id = id;
                }
                vistos.add(id);
                return item;
            });
        }
        function normalizarIdsColecao(nome) {
            const lista = normalizarIdsLista(COLECOES[nome].get(), COLECOES[nome].prefixo);
            COLECOES[nome].set(lista);
            return lista;
        }
        function documentosLocais(nome) {
            const mapa = new Map();
            normalizarIdsColecao(nome).forEach((item, i) => {
                const doc = clone(item);
                doc.id = String(item.id);
                doc._ordem = i;
                mapa.set(doc.id, JSON.stringify(doc));
            });
            return mapa;
        }
        function aplicarDocsColecao(nome, docs, preservarLocalSeVazio = false) {
            if (!docs.length && preservarLocalSeVazio && COLECOES[nome].get().length) {
                baseLocalDocs[nome] = documentosLocais(nome);
                return;
            }
            COLECOES[nome].set(clone(docs));
            baseLocalDocs[nome] = new Map(ultimosDocs[nome]);
            salvarCache();
            renderTudoSeguro();
        }
        function temDadosLocais() {
            return bandaFixa.length || cantores.length || convidados.length || repertorio.length || cultos.length || historicoEscalas.length;
        }

        // Escalas salvas antes da separação não têm a banda registrada, e o visitante não pode ler a banda fixa
        // (ela é privada). Copia a banda atual para essas escalas uma única vez; as que já têm banda não mudam.
        function completarBandaDasEscalas() {
            if (!isEditor() || modoLocal || !syncPrivadoLiberado || !bandaFixa.length) return false;
            let mudou = false;
            historicoEscalas.forEach(h => { if (!Array.isArray(h.banda)) { h.banda = clone(bandaFixa); mudou = true; } });
            return mudou;
        }

        async function marcarDocumentosLegados() {
            if (!window.fb || !isEditor() || !estruturaMigrada || marcandoLegado) return;
            if (!legadoPublico.doServidor || !legadoPrivado.doServidor) return;
            const pendentes = [];
            if (legadoPublico.existe && legadoPublico.raw && !legadoPublico.raw.migradoParaColecoes) {
                pendentes.push({ caminho: DOC_PUBLICO_LEGADO, raw: legadoPublico.raw, destino: legadoPublico });
            }
            if (legadoPrivado.existe && legadoPrivado.raw && !legadoPrivado.raw.migradoParaColecoes) {
                pendentes.push({ caminho: DOC_PRIVADO_LEGADO, raw: legadoPrivado.raw, destino: legadoPrivado });
            }
            if (!pendentes.length) return;
            marcandoLegado = true;
            try {
                const { db, doc, setDoc } = window.fb;
                for (const p of pendentes) {
                    const novo = Object.assign(clone(p.raw), { migradoParaColecoes: true });
                    await setDoc(doc(db, ...p.caminho), novo);
                    p.destino.raw = novo;
                }
            } catch (err) {
                console.warn('Não foi possível marcar os documentos antigos como migrados:', err);
            } finally {
                marcandoLegado = false;
            }
        }

        function salvarTudo() {
            clearTimeout(saveTimer);
            saveTimer = null;
            if (!isEditor()) return Promise.resolve(false);
            salvarCache();

            if (modoLocal) { setStatus('Salvo neste computador (sem nuvem)', 'amber'); return Promise.resolve(true); }
            if (!window.fb) { setStatus('Sem conexão com a nuvem. Alterações só neste aparelho.', 'rose'); return Promise.resolve(false); }
            if (!nuvemPronta()) { setStatus('Aguardando sincronizar a nuvem...', 'amber'); return Promise.resolve(false); }
            completarBandaDasEscalas();

            const operacoes = [];
            const novosUltimos = {}, novasBases = {};
            Object.keys(COLECOES).forEach(nome => {
                const locais = documentosLocais(nome);
                const ultimos = new Map(ultimosDocs[nome]);
                locais.forEach((json, id) => {
                    if (ultimos.get(id) !== json) {
                        operacoes.push(batch => batch.set(window.fb.doc(window.fb.db, nome, id), JSON.parse(json)));
                    }
                    ultimos.set(id, json);
                });
                baseLocalDocs[nome].forEach((json, id) => {
                    if (!locais.has(id)) {
                        operacoes.push(batch => batch.delete(window.fb.doc(window.fb.db, nome, id)));
                        ultimos.delete(id);
                    }
                });
                novosUltimos[nome] = ultimos;
                novasBases[nome] = locais;
            });

            const configLocal = Object.assign({}, configAtual || {}, {
                escalaAtivaTitulo: escalaAtivaTitulo || null,
                versaoEstrutura: 2
            });
            if (!configLocal.migradoEm) configLocal.migradoEm = new Date().toISOString();
            const configJson = JSON.stringify(configLocal);
            if (configJson !== ultimoConfig) {
                operacoes.push(batch => batch.set(window.fb.doc(window.fb.db, ...DOC_CONFIG), configLocal));
            }

            if (!operacoes.length) { setStatus('Salvo na nuvem', 'emerald'); return Promise.resolve(true); }

            const ultimosAnteriores = ultimosDocs, basesAnteriores = baseLocalDocs;
            const configAnterior = configAtual, ultimoConfigAnterior = ultimoConfig;
            ultimosDocs = novosUltimos;
            baseLocalDocs = novasBases;
            configAtual = configLocal;
            ultimoConfig = configJson;
            setStatus(navigator.onLine ? 'Salvando na nuvem...' : 'Offline: será enviado ao reconectar', 'amber');

            const lotes = [];
            for (let i = 0; i < operacoes.length; i += 450) lotes.push(operacoes.slice(i, i + 450));
            return lotes.reduce((promessa, lote) => promessa.then(() => {
                const batch = window.fb.writeBatch(window.fb.db);
                lote.forEach(op => op(batch));
                return batch.commit();
            }), Promise.resolve()).then(() => {
                estruturaMigrada = true;
                setStatus('Salvo na nuvem', 'emerald');
                marcarDocumentosLegados();
                return true;
            }).catch(err => {
                if (ultimosDocs === novosUltimos) ultimosDocs = ultimosAnteriores;
                if (baseLocalDocs === novasBases) baseLocalDocs = basesAnteriores;
                if (configAtual === configLocal) configAtual = configAnterior;
                if (ultimoConfig === configJson) ultimoConfig = ultimoConfigAnterior;
                console.error('Erro ao salvar no Firestore:', err);
                setStatus(err && err.code === 'permission-denied' ? 'Sem permissão para gravar (verifique login/regras)' : 'Erro ao sincronizar', 'rose');
                return false;
            });
        }

        function itensLegados(nome) {
            let itens = [];
            if (COLECOES[nome].publica) {
                if (legadoPublico.raw && Array.isArray(legadoPublico.raw[nome])) itens = legadoPublico.raw[nome];
                if (!itens.length && legadoPrivado.raw && Array.isArray(legadoPrivado.raw[nome])) itens = legadoPrivado.raw[nome];
            } else if (legadoPrivado.raw && Array.isArray(legadoPrivado.raw[nome])) {
                itens = legadoPrivado.raw[nome];
            }
            return normalizarIdsLista(clone(itens), COLECOES[nome].prefixo);
        }
        function mesclarParaMigracao(nome) {
            const mapa = new Map();
            itensLegados(nome).forEach(item => mapa.set(String(item.id), item));
            normalizarIdsLista(clone(COLECOES[nome].get()), COLECOES[nome].prefixo)
                .forEach(item => mapa.set(String(item.id), item));
            clone(snapshotsColecoes[nome]).forEach(item => mapa.set(String(item.id), item));
            COLECOES[nome].set([...mapa.values()]);
        }
        function migrarEstrutura() {
            if (migracaoEmAndamento || estruturaMigrada) return;
            migracaoEmAndamento = true;
            Object.keys(COLECOES).forEach(mesclarParaMigracao);
            if (legadoPrivado.raw && 'escalaAtivaTitulo' in legadoPrivado.raw && !escalaAtivaTitulo) {
                escalaAtivaTitulo = legadoPrivado.raw.escalaAtivaTitulo || null;
            }
            syncPublicoLiberado = true;
            syncPrivadoLiberado = true;
            salvarCache();
            renderTudoSeguro();
            salvarTudo().then(ok => {
                migracaoEmAndamento = false;
                if (ok) {
                    estruturaMigrada = true;
                    marcarDocumentosLegados();
                    aviso('Estrutura atualizada: dados separados em coleções.');
                }
            });
        }
        function tentarLiberarPublico() {
            if (syncPublicoLiberado || !colecoesPublicasCarregadas()) return;
            const temColecao = snapshotsColecoes.repertorio.length || snapshotsColecoes.historicoEscalas.length;
            const legado = legadoPublico.raw;
            const temLegado = !!(legado && !legado.migradoParaColecoes &&
                ((Array.isArray(legado.repertorio) && legado.repertorio.length) ||
                 (Array.isArray(legado.historicoEscalas) && legado.historicoEscalas.length)));
            const servidor = colecoesDoServidor.repertorio && colecoesDoServidor.historicoEscalas && legadoPublico.doServidor;
            if (!servidor && !temColecao && !temLegado) return;
            syncPublicoLiberado = true;
            if (temColecao || !temLegado) {
                aplicarDocsColecao('repertorio', snapshotsColecoes.repertorio, !colecoesDoServidor.repertorio);
                aplicarDocsColecao('historicoEscalas', snapshotsColecoes.historicoEscalas, !colecoesDoServidor.historicoEscalas);
            } else {
                repertorio = normalizarIdsLista(clone(legado.repertorio || []), 'rep');
                historicoEscalas = normalizarIdsLista(clone(legado.historicoEscalas || []), 'hist');
                baseLocalDocs.repertorio = new Map();
                baseLocalDocs.historicoEscalas = new Map();
                salvarCache();
                renderTudoSeguro();
            }
        }
        function tentarLiberarPrivado() {
            if (syncPrivadoLiberado || !podeLerPrivado()) return;
            if (!colecoesPublicasCarregadas() || !colecoesPrivadasCarregadas()) return;
            if (configAtual && Number(configAtual.versaoEstrutura) >= 2) {
                estruturaMigrada = true;
                syncPublicoLiberado = true;
                syncPrivadoLiberado = true;
                Object.keys(COLECOES).forEach(nome => {
                    aplicarDocsColecao(nome, snapshotsColecoes[nome], !colecoesDoServidor[nome]);
                });
                if (!saveTimer) escalaAtivaTitulo = configAtual.escalaAtivaTitulo || null;
                salvarCache();
                renderTudoSeguro();
                if (completarBandaDasEscalas()) salvarTudo();
                marcarDocumentosLegados();
                return;
            }
            if (tudoDoServidor()) migrarEstrutura();
        }

        function statusNuvem(snap) {
            if (!isEditor()) return;
            const pend = snap.metadata.hasPendingWrites;
            setStatus(pend ? 'Enviando...' : (snap.metadata.fromCache && !navigator.onLine ? 'Offline (usando cópia local)' : 'Sincronizado com a nuvem'), pend ? 'amber' : 'emerald');
        }
        function erroLeitura(err) {
            console.error('Erro ao ler a nuvem:', err);
            setStatus(err && err.code === 'permission-denied' ? 'Sem permissão de leitura (ajuste as regras)' : 'Erro ao ler a nuvem', 'rose');
        }
        function escutarColecao(nome) {
            const { db, collection, onSnapshot } = window.fb;
            return onSnapshot(collection(db, nome), OPCOES_SNAP, (snap) => {
                const docs = snap.docs.map(d => {
                    const bruto = clone(d.data());
                    bruto.id = d.id;
                    const ordem = typeof bruto._ordem === 'number' ? bruto._ordem : 999999;
                    delete bruto._ordem;
                    return { ordem, dados: bruto };
                }).sort((a, b) => a.ordem - b.ordem || String(a.dados.id).localeCompare(String(b.dados.id)));
                snapshotsColecoes[nome] = docs.map(x => x.dados);
                ultimosDocs[nome] = new Map(snap.docs.map(d => {
                    const bruto = clone(d.data());
                    bruto.id = d.id;
                    return [d.id, JSON.stringify(bruto)];
                }));
                colecoesCarregadas[nome] = true;
                if (!snap.metadata.fromCache) colecoesDoServidor[nome] = true;
                const liberada = COLECOES[nome].publica ? syncPublicoLiberado : syncPrivadoLiberado;
                if (liberada && !saveTimer) aplicarDocsColecao(nome, snapshotsColecoes[nome]);
                statusNuvem(snap);
                tentarLiberarPublico();
                tentarLiberarPrivado();
            }, erroLeitura);
        }
        function escutarLegado(caminho, destino, publica) {
            const { db, doc, onSnapshot } = window.fb;
            return onSnapshot(doc(db, ...caminho), OPCOES_SNAP, (snap) => {
                destino.existe = snap.exists();
                destino.raw = snap.exists() ? snap.data() : null;
                destino.carregado = true;
                if (!snap.metadata.fromCache) destino.doServidor = true;
                statusNuvem(snap);
                if (publica) tentarLiberarPublico();
                tentarLiberarPrivado();
                marcarDocumentosLegados();
            }, erroLeitura);
        }
        function escutarConfig() {
            const { db, doc, onSnapshot } = window.fb;
            return onSnapshot(doc(db, ...DOC_CONFIG), OPCOES_SNAP, (snap) => {
                configAtual = snap.exists() ? snap.data() : null;
                ultimoConfig = snap.exists() ? JSON.stringify(configAtual) : null;
                configCarregada = true;
                if (!snap.metadata.fromCache) configDoServidor = true;
                if (configAtual && Number(configAtual.versaoEstrutura) >= 2) estruturaMigrada = true;
                if (syncPrivadoLiberado && !saveTimer) {
                    escalaAtivaTitulo = configAtual ? (configAtual.escalaAtivaTitulo || null) : null;
                    salvarCache();
                    renderTudoSeguro();
                }
                statusNuvem(snap);
                tentarLiberarPrivado();
            }, erroLeitura);
        }

        // Visitante (ou líder que saiu): nada do que é privado fica na memória nem no cache do aparelho.
        function limparPrivado() {
            bandaFixa = []; cantores = []; convidados = []; cultos = []; escalaAtivaTitulo = null;
            ['bandaFixa', 'cantores', 'convidados', 'cultos'].forEach(nome => {
                colecoesCarregadas[nome] = false;
                colecoesDoServidor[nome] = false;
                snapshotsColecoes[nome] = [];
                ultimosDocs[nome] = new Map();
                baseLocalDocs[nome] = new Map();
            });
            configCarregada = false; configDoServidor = false; configAtual = null; ultimoConfig = null;
            legadoPrivado = { carregado: false, doServidor: false, existe: false, raw: null };
            syncPrivadoLiberado = false;
            salvarCache();
            renderTudoSeguro();
        }
        function gerenciarPrivado() {
            if (podeLerPrivado()) {
                if (privadoConectado) return;
                privadoConectado = true;
                unsubsPrivados = [
                    escutarColecao('bandaFixa'),
                    escutarColecao('cantores'),
                    escutarColecao('convidados'),
                    escutarColecao('cultos'),
                    escutarConfig(),
                    escutarLegado(DOC_PRIVADO_LEGADO, legadoPrivado, false)
                ];
            } else {
                unsubsPrivados.forEach(unsub => { try { unsub(); } catch (e) {} });
                unsubsPrivados = [];
                privadoConectado = false;
                limparPrivado();
            }
        }
        function conectarNuvem() {
            const { auth, onAuthStateChanged } = window.fb;
            if (!publicoConectado) {
                publicoConectado = true;
                escutarColecao('repertorio');
                escutarColecao('historicoEscalas');
                escutarLegado(DOC_PUBLICO_LEGADO, legadoPublico, true);
            }
            onAuthStateChanged(auth, (user) => {
                usuario = user;
                gerenciarPrivado();
                aplicarModoUI();
                tentarLiberarPublico();
                tentarLiberarPrivado();
            });
        }
        function iniciarNuvem() {
            if (modoLocal) { setStatus('Modo local (sem nuvem)', 'amber'); return; }
            const pronto = () => {
                if (!window.fb) { setStatus('Nuvem indisponível (sem internet?)', 'amber'); return; }
                conectarNuvem();
            };
            if (window.firebaseReady || window.firebaseFailed) pronto();
            else window.addEventListener('firebase-loaded', pronto, { once: true });
        }

        function renderTudoSeguro() {
            const a = document.activeElement;
            const digitando = a && a.closest && a.closest('#listaCultos') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
            if (digitando) { renderPendente = true; return; }
            renderTudo();
        }
        document.addEventListener('focusout', () => {
            if (!renderPendente) return;
            setTimeout(() => {
                const a = document.activeElement;
                const aindaDigitando = a && a.closest && a.closest('#listaCultos') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
                if (!aindaDigitando && renderPendente) { renderPendente = false; renderTudo(); }
            }, 250);
        });

        function renderTudo() {
            atualizarTabelasPessoas();
            renderizarHistorico();
            renderizarListaCifras();
            renderizarCultos();
            atualizarBalaoEscala();
            atualizarDatalistRep();
            atualizarAvisoBackup();
        }

        // =====================================================================
        // LOGIN
        // =====================================================================
        function abrirLogin() {
            if (!window.fb) { aviso('Login indisponível: a nuvem não carregou. Verifique a internet.'); return; }
            document.getElementById('loginErro').classList.add('hidden');
            document.getElementById('modalLogin').classList.remove('hidden');
            document.getElementById('loginEmail').focus();
        }
        function fecharLogin() { document.getElementById('modalLogin').classList.add('hidden'); }

        async function entrar(e) {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value.trim();
            const senha = document.getElementById('loginSenha').value;
            const erro = document.getElementById('loginErro');
            try {
                await window.fb.signIn(window.fb.auth, email, senha);
                document.getElementById('loginSenha').value = '';
                fecharLogin();
                aviso('Login realizado.');
            } catch (err) {
                const msgs = {
                    'auth/invalid-credential': 'E-mail ou senha incorretos.',
                    'auth/wrong-password': 'E-mail ou senha incorretos.',
                    'auth/user-not-found': 'E-mail ou senha incorretos.',
                    'auth/invalid-email': 'E-mail inválido.',
                    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.',
                    'auth/network-request-failed': 'Sem internet.'
                };
                erro.textContent = msgs[err.code] || ('Não foi possível entrar (' + (err.code || 'erro') + ').');
                erro.classList.remove('hidden');
            }
        }
        function sair() {
            if (window.fb) window.fb.signOut(window.fb.auth);
            aviso('Você saiu da área do líder.');
        }

        // =====================================================================
        // INTERFACE: modo líder x visitante
        // =====================================================================
        function aplicarModoUI() {
            const editor = isEditor();
            setHidden('barraSuperiorAdmin', !editor);
            setHidden('barraVisitante', editor);
            setHidden('btnAreaLider', modoPublico || modoLocal);
            setHidden('btnSair', !usuario || modoPublico);
            setHidden('acoesLiderMenu', !editor);
            setHidden('btnAreaLiderMenu', editor || modoPublico || modoLocal);
            setHidden('btnSairMenu', !usuario || modoPublico);

            if (editor) {
                document.getElementById('tituloPrincipalApp').innerText = 'Escalas & Repertório';
                document.getElementById('subtituloPrincipalApp').innerText = 'Gestão de cultos, repertório de músicas e arquivo por datas.';
            } else {
                document.getElementById('tituloPrincipalApp').innerText = 'Escalas de Louvor';
                document.getElementById('subtituloPrincipalApp').innerText = 'Consulte as escalas do mês e a lista de cifras.';
            }

            if (ultimoEditor !== editor) {
                ultimoEditor = editor;
                mudarAba(editor ? 'escala' : 'historico');
            } else {
                mudarAba(abaAtual || (editor ? 'escala' : 'historico'));
            }
            renderTudoSeguro();
        }

        function mudarAba(aba) {
            if (ABAS_LIDER.includes(aba) && !isEditor()) aba = 'historico';
            pararRolagem();
            abaAtual = aba;
            ABAS.forEach(a => {
                const oculta = ABAS_LIDER.includes(a) && !isEditor();
                document.getElementById('conteudo-' + a).classList.toggle('hidden', a !== aba);
                document.getElementById('tab-' + a).className = CLASSE_ABA + (a === aba ? ' btn-glow' : ' btn-secondary-custom') + (oculta ? ' hidden' : '');
            });
            montarMenuLateral();
        }

        // ---------- Menu lateral (celular) ----------
        const ROTULOS_ABA = {
            escala: ['fa-calendar-days', 'Escala Ativa'], historico: ['fa-folder-open', 'Escalas Salvas'],
            repertorio: ['fa-music', 'Novo Repertório'], listacifras: ['fa-book-open', 'Lista de Cifras'],
            pessoas: ['fa-users-gear', 'Banda e Cantores'], convidados: ['fa-star', 'Convidados']
        };
        function montarMenuLateral() {
            const nav = document.getElementById('navMenuLateral');
            if (!nav) return;
            nav.innerHTML = ABAS.filter(a => !(ABAS_LIDER.includes(a) && !isEditor())).map(a => {
                const [icone, rotulo] = ROTULOS_ABA[a];
                const ativa = a === abaAtual;
                return `<button type="button" onclick="irParaAba('${a}')" ${ativa ? 'aria-current="page"' : ''} class="w-full text-left px-4 py-3.5 rounded-2xl text-sm font-extrabold flex items-center gap-3 ${ativa ? 'btn-glow' : 'btn-secondary-custom'}"><i class="fa-solid ${icone} w-5 text-center"></i> ${rotulo}</button>`;
            }).join('');
            const t = document.getElementById('tituloAbaMobile');
            if (t && ROTULOS_ABA[abaAtual]) t.innerText = ROTULOS_ABA[abaAtual][1];
            const modo = document.getElementById('modoMenuLateral');
            if (modo) modo.innerText = isEditor() ? 'Modo líder' : 'Somente leitura';
        }
        function menuAberto() {
            const d = document.getElementById('drawerMenu');
            return !!d && !d.classList.contains('fechado');
        }
        function abrirMenu() {
            montarMenuLateral();
            document.getElementById('drawerMenu').classList.remove('fechado');
            document.getElementById('drawerFundo').classList.remove('fechado');
            document.getElementById('drawerMenu').setAttribute('aria-hidden', 'false');
            document.getElementById('btnMenuLateral').setAttribute('aria-expanded', 'true');
            document.body.style.overflow = 'hidden';
        }
        function fecharMenu() {
            const d = document.getElementById('drawerMenu'), f = document.getElementById('drawerFundo'), b = document.getElementById('btnMenuLateral');
            if (d) { d.classList.add('fechado'); d.setAttribute('aria-hidden', 'true'); }
            if (f) f.classList.add('fechado');
            if (b) b.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        }
        function irParaAba(a) {
            mudarAba(a);
            fecharMenu();
            const alvo = document.getElementById('conteudo-' + a);
            if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        (function () {
            const d = document.getElementById('drawerMenu');
            let x0 = null;
            if (d) {
                d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
                d.addEventListener('touchend', (e) => { if (x0 !== null && x0 - e.changedTouches[0].clientX > 60) fecharMenu(); x0 = null; }, { passive: true });
            }
            window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => { if (e.matches) fecharMenu(); });
        })();

        function mudarFundo(cor) {
            document.body.className = document.body.className.replace(/theme-bg-\w+/g, '').trim();
            document.body.classList.add('theme-bg-' + cor);
            localStorage.setItem('igreja_theme_bg_v28', cor);
            ['selectBg', 'selectBg2', 'selectBgMenu'].forEach(id => { const s = document.getElementById(id); if (s) s.value = cor; });
        }

        function copiarLinkPublico() {
            const base = modoLocal ? LINK_PUBLICO_BASE : window.location.href.split('?')[0].split('#')[0];
            const link = base + '?modo=publico';
            navigator.clipboard.writeText(link)
                .then(() => aviso('Link copiado! Pode enviar no WhatsApp.'))
                .catch(() => prompt('Copie o link público abaixo:', link));
        }

        // =====================================================================
        // BACKUP (JSON)
        // =====================================================================
        function atualizarAvisoBackup() {
            const el = document.getElementById('statusBackup');
            if (!el) return;
            const iso = localStorage.getItem('igreja_ultimo_backup_v29');
            if (!iso) { el.textContent = 'Backup JSON: nunca feito'; el.className = 'text-xs text-rose-400'; return; }
            const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
            el.textContent = 'Último backup: ' + new Date(iso).toLocaleDateString('pt-BR') + (dias > 7 ? ' (faça um novo!)' : '');
            el.className = 'text-xs ' + (dias > 7 ? 'text-amber-400' : 'text-muted-custom');
        }

        function baixarArquivoJSON(nome, dados) {
            const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = nome;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }
        function exportarBackup() {
            const dados = Object.assign({ versao: 30, exportadoEm: new Date().toISOString() }, dadosAtuais());
            baixarArquivoJSON('backup_escala_igreja_' + hojeISO() + '.json', dados);
            localStorage.setItem('igreja_ultimo_backup_v29', new Date().toISOString());
            atualizarAvisoBackup();
            aviso('Backup exportado.');
        }
        function nomeExiste(lista, nome) {
            const n = (nome || '').trim().toLowerCase();
            return lista.some(x => (x.nome || '').trim().toLowerCase() === n);
        }
        function bpmValido(v) {
            if (!v || !String(v).trim()) return true; // BPM é opcional
            const n = Number(v);
            return Number.isFinite(n) && n >= 40 && n <= 240;
        }
        function dataPassada(iso) { return !!iso && iso < hojeISO(); }
        function validarBackup(d) {
            if (!d || typeof d !== 'object' || Array.isArray(d)) return 'o arquivo não é um backup válido (esperava um objeto JSON).';
            const campos = ['bandaFixa', 'cantores', 'convidados', 'repertorio', 'cultos', 'historicoEscalas'];
            if (!campos.some(c => c in d)) return 'o arquivo não tem nenhum dado do sistema (banda, cantores, repertório, cultos ou histórico).';
            for (const c of campos) {
                if (c in d && !Array.isArray(d[c])) return 'o campo "' + c + '" não é uma lista.';
            }
            const temNome = (item, campo) => item && typeof item === 'object' && typeof item[campo] === 'string' && item[campo].trim() !== '';
            for (const m of (d.repertorio || [])) {
                if (!temNome(m, 'nome') || typeof m.tom !== 'string') return 'há uma música no repertório sem nome ou sem tom.';
            }
            for (const c of (d.cantores || []).concat(d.convidados || [])) {
                if (!temNome(c, 'nome')) return 'há um cantor ou convidado sem nome.';
            }
            for (const b of (d.bandaFixa || [])) {
                if (!temNome(b, 'instrumento') || !temNome(b, 'musico')) return 'há um item da banda fixa sem instrumento ou sem músico.';
            }
            for (const c of (d.cultos || []).concat(d.historicoEscalas || [])) {
                if (!c || typeof c !== 'object') return 'há um culto ou escala salva inválido no arquivo.';
                if ('momentos' in c && !Array.isArray(c.momentos)) return 'há um culto com momentos inválidos no arquivo.';
            }
            if ('escalaAtivaTitulo' in d && d.escalaAtivaTitulo !== null && typeof d.escalaAtivaTitulo !== 'string') return 'o título da escala ativa é inválido.';
            return '';
        }

        function importarBackup(event) {
            const input = event.target;
            const file = input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function (e) {
                try {
                    const d = JSON.parse(e.target.result);
                    const erro = validarBackup(d);
                    if (erro) { aviso('Arquivo inválido: ' + erro); return; }
                    if (!modoLocal && !nuvemPronta()) { aviso('Aguarde a nuvem carregar antes de importar.'); return; }
                    const resumo = 'O arquivo tem ' + (d.repertorio || []).length + ' música(s), ' + (d.cantores || []).length + ' cantor(es), ' + (d.convidados || []).length + ' convidado(s) e ' + (d.historicoEscalas || []).length + ' escala(s) salva(s).';
                    if (!confirm(resumo + ' Importar vai SUBSTITUIR os dados atuais' + (modoLocal ? '.' : ' (inclusive os da nuvem).') + ' Antes de substituir, um backup dos dados atuais será baixado. Continuar?')) return;
                    const agora = new Date();
                    const carimbo = hojeISO() + '-' + String(agora.getHours()).padStart(2, '0') + String(agora.getMinutes()).padStart(2, '0');
                    baixarArquivoJSON('backup-antes-importar-' + carimbo + '.json', Object.assign({ versao: 30, exportadoEm: agora.toISOString() }, dadosAtuais()));
                    const arr = v => Array.isArray(v) ? v : [];
                    bandaFixa = arr(d.bandaFixa);
                    cantores = arr(d.cantores);
                    convidados = arr(d.convidados);
                    repertorio = arr(d.repertorio);
                    cultos = arr(d.cultos);
                    historicoEscalas = arr(d.historicoEscalas);
                    escalaAtivaTitulo = d.escalaAtivaTitulo || null;
                    salvarTudo();
                    renderTudo();
                    aviso('Dados importados com sucesso! O backup anterior foi baixado antes da troca.');
                } catch (err) { aviso('Erro ao ler o arquivo de backup.'); }
            };
            reader.readAsText(file);
            input.value = '';
        }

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

        // =====================================================================
        // BANDA, CANTORES E CONVIDADOS
        // =====================================================================
        function adicionarBandaFixa(e) {
            e.preventDefault();
            if (!isEditor()) return;
            const instrumento = document.getElementById('instrumentoNome').value.trim();
            const musico = document.getElementById('musicoNome').value.trim();
            if (!instrumento || !musico) return;
            if (bandaFixa.some(b => (b.instrumento || '').trim().toLowerCase() === instrumento.toLowerCase() && (b.musico || '').trim().toLowerCase() === musico.toLowerCase())) { aviso('Esse músico já está na banda fixa com esse instrumento.'); return; }
            bandaFixa.push({ id: Date.now().toString(), instrumento, musico });
            document.getElementById('instrumentoNome').value = '';
            document.getElementById('musicoNome').value = '';
            salvarTudo();
            atualizarTabelasPessoas();
        }
        function removerBandaFixa(id) {
            if (!isEditor() || !confirm('Remover da banda fixa?')) return;
            bandaFixa = bandaFixa.filter(b => b.id !== id);
            salvarTudo();
            atualizarTabelasPessoas();
        }
        function adicionarCantor(e) {
            e.preventDefault();
            if (!isEditor()) return;
            const nome = document.getElementById('novoCantorNome').value.trim();
            if (!nome) return;
            if (nomeExiste(cantores, nome)) { aviso('Esse cantor já está cadastrado.'); return; }
            if (nomeExiste(convidados, nome)) { aviso('Esse nome já está cadastrado como convidado.'); return; }
            cantores.push({ id: Date.now().toString(), nome });
            document.getElementById('novoCantorNome').value = '';
            salvarTudo();
            atualizarTabelasPessoas();
        }
        function removerCantor(id) {
            if (!isEditor() || !confirm('Remover este cantor?')) return;
            cantores = cantores.filter(c => c.id !== id);
            salvarTudo();
            atualizarTabelasPessoas();
        }
        function adicionarConvidado(e) {
            e.preventDefault();
            if (!isEditor()) return;
            const nome = document.getElementById('novoConvidadoNome').value.trim();
            if (!nome) return;
            if (nomeExiste(convidados, nome)) { aviso('Esse convidado já está cadastrado.'); return; }
            if (nomeExiste(cantores, nome)) { aviso('Esse nome já está cadastrado como cantor oficial.'); return; }
            convidados.push({ id: Date.now().toString(), nome });
            document.getElementById('novoConvidadoNome').value = '';
            salvarTudo();
            atualizarTabelasPessoas();
        }
        function removerConvidado(id) {
            if (!isEditor() || !confirm('Remover este convidado?')) return;
            convidados = convidados.filter(c => c.id !== id);
            salvarTudo();
            atualizarTabelasPessoas();
        }

        function atualizarTabelasPessoas() {
            const mes = hojeISO().slice(0, 7);
            const btn = (fn, id) => `<button onclick="${fn}('${idSeguro(id)}')" class="text-rose-400 hover:text-rose-300 p-2"><i class="fa-solid fa-trash-can"></i></button>`;

            const tbBanda = document.getElementById('tabelaBandaFixa');
            if (tbBanda) tbBanda.innerHTML = bandaFixa.map(b => `<tr>
                <td class="py-3.5 px-2 font-bold">${esc(b.instrumento)}</td>
                <td class="py-3.5 px-2 text-muted-custom">${esc(b.musico)}</td>
                <td class="py-3.5 px-2 text-center">${btn('removerBandaFixa', b.id)}</td></tr>`).join('');

            const tbCantores = document.getElementById('tabelaCantores');
            if (tbCantores) tbCantores.innerHTML = cantores.map(c => `<tr>
                <td class="py-3.5 px-2 font-bold">${esc(c.nome)}</td>
                <td class="py-3.5 px-2 text-center font-mono">${contarVezesNoMes(c.nome, mes)}</td>
                <td class="py-3.5 px-2 text-center">${btn('removerCantor', c.id)}</td></tr>`).join('');

            const tbConvidados = document.getElementById('tabelaConvidados');
            if (tbConvidados) tbConvidados.innerHTML = convidados.map(c => {
                const total = contarVezesNoMes(c.nome, mes);
                return `<tr>
                    <td class="py-3.5 px-2 font-bold">${esc(c.nome)}</td>
                    <td class="py-3.5 px-2 text-center font-mono ${total >= 1 ? 'text-amber-400 font-bold' : 'text-muted-custom'}">${total} / 1</td>
                    <td class="py-3.5 px-2 text-center">${btn('removerConvidado', c.id)}</td></tr>`;
            }).join('');
        }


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
    