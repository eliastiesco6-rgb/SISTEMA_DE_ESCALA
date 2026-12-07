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

