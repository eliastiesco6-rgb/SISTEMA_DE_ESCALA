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

