const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const PASTA_UPLOADS = path.join(__dirname, 'uploads');
const TEMPO_LIMITE_MS = 5 * 60 * 1000; // 5 minutos

app.use(express.urlencoded({ extended: true }));

if (!fs.existsSync(PASTA_UPLOADS)) {
    fs.mkdirSync(PASTA_UPLOADS);
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, PASTA_UPLOADS),
    filename: (req, file, cb) => cb(null, file.originalname)
});
const upload = multer({ storage });

const escapeHTML = str => str.replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
}[tag] || tag));

app.get('/', (req, res) => {
    fs.readdir(PASTA_UPLOADS, (err, arquivos) => {
        let listaArquivos = '';
        const agora = Date.now();
        let indexAnimacao = 0; // Para fazer o efeito de cascata ao carregar

        if (arquivos && arquivos.length > 0) {
            arquivos.forEach(arq => {
                const caminhoArquivo = path.join(PASTA_UPLOADS, arq);
                
                try {
                    const status = fs.statSync(caminhoArquivo);
                    const tempoCriacao = status.birthtimeMs || status.mtimeMs;
                    const tempoExpiracao = tempoCriacao + TEMPO_LIMITE_MS;

                    if (agora < tempoExpiracao) {
                        const isTexto = arq.startsWith('Mensagem_');
                        const delayAnimacao = (indexAnimacao * 0.1).toFixed(2);
                        indexAnimacao++;
                        
                        let conteudoVisual = '';
                        
                        if (isTexto) {
                            const conteudoRaw = fs.readFileSync(caminhoArquivo, 'utf8');
                            let conteudoSeguro = escapeHTML(conteudoRaw);
                            conteudoSeguro = conteudoSeguro.replace(
                                /(https?:\/\/[^\s]+)/g, 
                                '<a href="$1" target="_blank" class="text-link" rel="noopener noreferrer">$1</a>'
                            );
                            
                            conteudoVisual = `
                                <div class="message-content">
                                    ${conteudoSeguro}
                                </div>
                            `;
                        }

                        listaArquivos += `
                            <div class="file-item" data-expiracao="${tempoExpiracao}" style="animation-delay: ${delayAnimacao}s">
                                <div class="file-header">
                                    <div class="file-title">
                                        <div class="icon">${isTexto ? '📝' : '🗂️'}</div>
                                        <span>${isTexto ? 'Nota de Texto' : arq}</span>
                                    </div>
                                    <a href="/download/${encodeURIComponent(arq)}" target="_blank" class="btn-download">Download</a>
                                </div>
                                ${conteudoVisual}
                                <div class="file-footer">
                                    <span class="relogio">Calculando...</span>
                                </div>
                            </div>`;
                    }
                } catch (e) {
                    // Ignora
                }
            });
        }

        if (listaArquivos === '') {
            listaArquivos = `
                <div class="empty-state">
                    <div class="empty-icon">✨</div>
                    <p>O espaço está limpo. Envie algo acima!</p>
                </div>`;
        }

        const html = `
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
            <meta charset="UTF-8">
            <title>Drop Local</title>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
                :root { 
                    --bg-gradient-1: #fdfbfb;
                    --bg-gradient-2: #ebedee;
                    --surface: rgba(255, 255, 255, 0.9);
                    --text-main: #1d1d1f;
                    --text-muted: #86868b;
                    --accent: #0071e3;
                    --accent-hover: #0077ed;
                    --danger: #ff3b30;
                    --border: rgba(0,0,0,0.06);
                    --shadow: 0 10px 30px rgba(0,0,0,0.04);
                    --radius: 20px;
                }

                * { box-sizing: border-box; margin: 0; padding: 0; }

                body { 
                    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    background: linear-gradient(135deg, var(--bg-gradient-1) 0%, var(--bg-gradient-2) 100%);
                    background-attachment: fixed;
                    color: var(--text-main); 
                    min-height: 100vh;
                    padding: 40px 20px;
                    line-height: 1.5;
                    -webkit-font-smoothing: antialiased;
                }

                .container { max-width: 760px; margin: 0 auto; }
                
                .header { text-align: center; margin-bottom: 48px; animation: fadeInDown 0.6s ease-out; }
                .header h1 { font-size: 2.2rem; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 8px; }
                .header p { color: var(--text-muted); font-size: 1.1rem; }
                
                .panels { 
                    display: grid; 
                    grid-template-columns: 1fr 1fr; 
                    gap: 20px; 
                    margin-bottom: 48px;
                    animation: fadeInUp 0.6s ease-out 0.1s both;
                }
                @media(max-width: 600px) { .panels { grid-template-columns: 1fr; } }
                
                .panel { 
                    background: var(--surface); 
                    padding: 24px; 
                    border-radius: var(--radius); 
                    border: 1px solid var(--border);
                    box-shadow: var(--shadow); 
                    backdrop-filter: blur(10px);
                    transition: transform 0.3s ease;
                }
                .panel:hover { transform: translateY(-2px); }
                
                .panel h3 { font-size: 1.1rem; font-weight: 600; margin-bottom: 16px; color: var(--text-main); }
                
                input[type=file], textarea { 
                    width: 100%; 
                    padding: 12px 14px; 
                    margin-bottom: 16px; 
                    border: 1px solid var(--border); 
                    border-radius: 12px; 
                    background: rgba(0,0,0,0.02);
                    font-family: inherit;
                    font-size: 0.95rem;
                    transition: all 0.2s ease;
                }
                input[type=file]:focus, textarea:focus {
                    outline: none;
                    border-color: var(--accent);
                    background: #fff;
                    box-shadow: 0 0 0 4px rgba(0, 113, 227, 0.1);
                }
                textarea { resize: vertical; min-height: 80px; }
                
                button { 
                    background: var(--accent); 
                    color: white; 
                    border: none; 
                    padding: 12px 20px; 
                    border-radius: 12px; 
                    font-size: 1rem;
                    font-weight: 600;
                    cursor: pointer; 
                    width: 100%; 
                    transition: all 0.2s ease;
                }
                button:hover { background: var(--accent-hover); }
                button:active { transform: scale(0.97); }
                
                .list-section h2 { 
                    font-size: 1.3rem; 
                    font-weight: 600;
                    margin-bottom: 20px; 
                    padding-bottom: 12px;
                    border-bottom: 1px solid var(--border);
                }
                
                .file-item { 
                    background: #fff; 
                    padding: 20px; 
                    border-radius: 16px; 
                    margin-bottom: 16px; 
                    border: 1px solid var(--border);
                    box-shadow: 0 4px 15px rgba(0,0,0,0.02); 
                    animation: fadeInUp 0.5s ease-out both;
                    transition: opacity 0.4s ease, transform 0.4s ease;
                }
                
                .file-header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: center; 
                    margin-bottom: 12px; 
                }
                
                .file-title { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 1.05rem;}
                .file-title .icon { font-size: 1.2rem; background: #f5f5f7; padding: 6px; border-radius: 8px;}
                
                .message-content {
                    background: #f5f5f7;
                    padding: 16px;
                    border-radius: 12px;
                    margin-bottom: 16px;
                    font-size: 0.95rem;
                    color: #333;
                    white-space: pre-wrap; 
                    word-wrap: break-word;
                    border-left: 3px solid var(--accent);
                }
                
                .text-link { color: var(--accent); text-decoration: none; font-weight: 500; }
                .text-link:hover { text-decoration: underline; }

                .btn-download { 
                    background: #f5f5f7; 
                    color: var(--text-main); 
                    text-decoration: none; 
                    padding: 8px 16px; 
                    border-radius: 20px; 
                    font-weight: 600; 
                    font-size: 0.85rem;
                    transition: all 0.2s ease;
                }
                .btn-download:hover { background: #e8e8ed; }
                
                .file-footer { display: flex; font-size: 0.85rem; color: var(--text-muted); }
                
                .relogio { font-variant-numeric: tabular-nums; font-weight: 500; transition: color 0.3s ease; }
                .relogio.urgente { 
                    color: var(--danger); 
                    animation: pulse 1.5s infinite; 
                }

                .empty-state { text-align: center; padding: 60px 20px; color: var(--text-muted); }
                .empty-icon { font-size: 2.5rem; margin-bottom: 12px; opacity: 0.5; }

                /* Keyframes para Animações */
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes fadeInDown {
                    from { opacity: 0; transform: translateY(-20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes pulse {
                    0% { opacity: 1; }
                    50% { opacity: 0.6; }
                    100% { opacity: 1; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <header class="header">
                    <h1>Drop Temporário</h1>
                    <p>Compartilhe arquivos e notas. Tudo evapora em 5 minutos.</p>
                </header>
                
                <div class="panels">
                    <div class="panel">
                        <h3>Enviar Arquivo</h3>
                        <form action="/upload" method="post" enctype="multipart/form-data" onsubmit="this.querySelector('button').innerText = 'Enviando...'">
                            <input type="file" name="arquivo" required>
                            <button type="submit">Fazer Upload</button>
                        </form>
                    </div>
                    
                    <div class="panel">
                        <h3>Enviar Texto ou Link</h3>
                        <form action="/texto" method="post" onsubmit="this.querySelector('button').innerText = 'Salvando...'">
                            <textarea name="texto" placeholder="Cole um link ou digite uma nota rápida..." required></textarea>
                            <button type="submit">Salvar Nota</button>
                        </form>
                    </div>
                </div>

                <section class="list-section">
                    <h2>Itens Ativos</h2>
                    ${listaArquivos}
                </section>
            </div>

            <script>
                function atualizarRelogios() {
                    const itens = document.querySelectorAll('.file-item[data-expiracao]');
                    const agora = Date.now();

                    itens.forEach(item => {
                        const tempoExpiracao = parseInt(item.getAttribute('data-expiracao'));
                        const diferenca = tempoExpiracao - agora;
                        const spanRelogio = item.querySelector('.relogio');

                        if (diferenca <= 0) {
                            spanRelogio.innerHTML = 'Evaporou 💨';
                            spanRelogio.classList.remove('urgente');
                            item.style.opacity = '0.4';
                            item.style.filter = 'grayscale(100%)';
                            const btn = item.querySelector('.btn-download');
                            if(btn) btn.style.display = 'none';
                            return;
                        }

                        const minutos = Math.floor((diferenca / 1000) / 60);
                        const segundos = Math.floor((diferenca / 1000) % 60);
                        const minFormatado = minutos < 10 ? '0' + minutos : minutos;
                        const segFormatado = segundos < 10 ? '0' + segundos : segundos;

                        // Se faltar menos de 1 minuto, adiciona a classe "urgente" para pulsar e ficar vermelho
                        if (minutos === 0 && segundos <= 59) {
                            spanRelogio.classList.add('urgente');
                        } else {
                            spanRelogio.classList.remove('urgente');
                        }

                        spanRelogio.innerHTML = \`Expira em \${minFormatado}:\${segFormatado}\`;
                    });
                }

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
        setTimeout(() => {
            fs.unlink(caminhoArquivo, (err) => {});
        }, TEMPO_LIMITE_MS);
    }
    res.redirect('/');
});

app.post('/texto', (req, res) => {
    const textoDigitado = req.body.texto;
    if (textoDigitado && textoDigitado.trim() !== '') {
        const nomeArquivo = `Mensagem_${Date.now()}.txt`;
        const caminhoArquivo = path.join(PASTA_UPLOADS, nomeArquivo);

        fs.writeFileSync(caminhoArquivo, textoDigitado);
        setTimeout(() => {
            fs.unlink(caminhoArquivo, (err) => {});
        }, TEMPO_LIMITE_MS);
    }
    res.redirect('/');
});

app.get('/download/:nome', (req, res) => {
    const arquivoPath = path.join(PASTA_UPLOADS, req.params.nome);
    if (fs.existsSync(arquivoPath)) {
        res.download(arquivoPath);
    } else {
        res.status(404).send('Este item já não existe mais.');
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor rodando em: http://localhost:${PORT}`);
});