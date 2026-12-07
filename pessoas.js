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


