const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const PASTA_UPLOADS = path.join(__dirname, 'uploads');
const TEMPO_LIMITE_MS = 5 * 60 * 1000; // 5 minutos em milissegundos

if (!fs.existsSync(PASTA_UPLOADS)) {
    fs.mkdirSync(PASTA_UPLOADS);
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, PASTA_UPLOADS),
    filename: (req, file, cb) => cb(null, file.originalname)
});
const upload = multer({ storage });

app.get('/', (req, res) => {
    fs.readdir(PASTA_UPLOADS, (err, arquivos) => {
        let listaArquivos = '';
        const agora = Date.now();

        if (arquivos && arquivos.length > 0) {
            arquivos.forEach(arq => {
                const caminhoArquivo = path.join(PASTA_UPLOADS, arq);
                
                // Lê as informações do arquivo no disco para saber que horas ele foi criado
                const status = fs.statSync(caminhoArquivo);
                const tempoCriacao = status.birthtimeMs || status.mtimeMs;
                const tempoExpiracao = tempoCriacao + TEMPO_LIMITE_MS;

                // Só mostra o arquivo se ele ainda não expirou
                if (agora < tempoExpiracao) {
                    const link = `http://${req.headers.host}/download/${encodeURIComponent(arq)}`;
                    // Colocamos o tempo de expiração escondido em um atributo HTML (data-expiracao)
                    listaArquivos += `
                        <li data-expiracao="${tempoExpiracao}">
                            <strong>${arq}</strong><br>
                            Link: <a href="/download/${encodeURIComponent(arq)}" target="_blank"><code>${link}</code></a><br>
                            <span class="relogio" style="color: #d9534f; font-weight: bold; font-size: 0.9em;">
                                🕒 Calculando tempo...
                            </span>
                        </li>`;
                }
            });
        }

        if (listaArquivos === '') {
            listaArquivos = '<p>Nenhum arquivo disponível no momento.</p>';
        }

        const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Transferência Local - Node.js</title>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
                body { font-family: sans-serif; max-width: 600px; margin: 20px auto; padding: 0 15px; }
                .caixa { background: #f4f4f9; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
                input[type=file] { margin-bottom: 10px; }
                button { background: #28a745; color: white; border: none; padding: 10px 15px; border-radius: 4px; cursor: pointer; }
                li { margin: 15px 0; word-break: break-all; background: #fff; padding: 10px; border: 1px solid #ddd; border-radius: 4px; list-style: none; }
                ul { padding-left: 0; }
                code { background: #e0e0e0; padding: 2px 6px; border-radius: 4px; }
            </style>
        </head>
        <body>
            <h2>📁 Compartilhador</h2>
            <div class="caixa">
                <form action="/upload" method="post" enctype="multipart/form-data">
                    <input type="file" name="arquivo" required><br>
                    <button type="submit">Gerar Link de Download</button>
                </form>
            </div>
            <h3>Arquivos Disponíveis:</h3>
            <ul>${listaArquivos}</ul>

            <script>
                // Função que roda diretamente no navegador para atualizar o cronômetro
                function atualizarRelogios() {
                    const itens = document.querySelectorAll('li[data-expiracao]');
                    const agora = Date.now();

                    itens.forEach(item => {
                        const tempoExpiracao = parseInt(item.getAttribute('data-expiracao'));
                        const diferenca = tempoExpiracao - agora;
                        const spanRelogio = item.querySelector('.relogio');

                        // Se o tempo acabou
                        if (diferenca <= 0) {
                            spanRelogio.innerHTML = '🗑️ <b>Arquivo expirado/excluído!</b>';
                            spanRelogio.style.color = '#999';
                            item.style.opacity = '0.5';
                            return;
                        }

                        // Formata o horário exato em que vai ser excluído (ex: 14:30:00)
                        const dataFim = new Date(tempoExpiracao);
                        const horaExata = dataFim.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

                        // Formata a contagem regressiva em Minutos e Segundos
                        const minutos = Math.floor((diferenca / 1000) / 60);
                        const segundos = Math.floor((diferenca / 1000) % 60);
                        const minFormatado = minutos < 10 ? '0' + minutos : minutos;
                        const segFormatado = segundos < 10 ? '0' + segundos : segundos;

                        spanRelogio.innerHTML = \`⏱️ Auto-exclusão às \${horaExata} (restam \${minFormatado}m e \${segFormatado}s)\`;
                    });
                }

                // Roda o cálculo na hora que a página abre e depois repete a cada 1 segundo (1000ms)
                atualizarRelogios();
                setInterval(atualizarRelogios, 1000);
            </script>
        </body>
        </html>`;
        
        res.send(html);
    });
});

app.post('/upload', upload.single('arquivo'), (req, res) => {
    if (req.file) {
        const caminhoArquivo = req.file.path;
        const nomeArquivo = req.file.originalname;

        console.log(`⏱️ Arquivo "${nomeArquivo}" recebido. Será apagado em 5 minutos...`);

        setTimeout(() => {
            fs.unlink(caminhoArquivo, (err) => {
                if (!err) {
                    console.log(`🗑️ Arquivo "${nomeArquivo}" foi auto-excluído após 5 minutos!`);
                }
            });
        }, TEMPO_LIMITE_MS);
    }
    res.redirect('/');
});

app.get('/download/:nome', (req, res) => {
    const arquivoPath = path.join(PASTA_UPLOADS, req.params.nome);
    if (fs.existsSync(arquivoPath)) {
        res.download(arquivoPath);
    } else {
        res.status(404).send('❌ Erro: Este arquivo já expirou e foi excluído pelo servidor.');
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Servidor rodando! Acesse: http://localhost:${PORT}`);
});