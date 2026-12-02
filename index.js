import express from 'express';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import { RedisStore } from 'connect-redis';
import { createClient } from 'redis';

const host = '0.0.0.0';
const porta = 3000;
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET;

const app = express();

if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET deve conter pelo menos 32 caracteres.');
}

app.set('trust proxy', isProduction ? 1 : false);

var listaUsuarios = [];
var listaMensagens = [];

const redisClient = process.env.REDIS_URL
    ? createClient({ url: process.env.REDIS_URL })
    : null;

if (isProduction && !redisClient) {
    throw new Error('REDIS_URL deve estar configurada em produção.');
}

if (redisClient) {
    redisClient.on('error', (erro) => {
        console.error('Erro na conexão com Redis:', erro);
    });
    await redisClient.connect();
} else {
    console.warn('REDIS_URL não configurada; usando sessões em memória apenas em desenvolvimento.');
}

const sessionStore = redisClient
    ? new RedisStore({ client: redisClient, prefix: 'batepapo:sess:' })
    : undefined;

const cookieSecurityOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax'
};

app.use(session({
    ...(sessionStore ? { store: sessionStore } : {}),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        ...cookieSecurityOptions,
        maxAge: 1000 * 60 * 30
    }
}));

app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));


function estaAutenticado(requisicao, resposta, proximo) {
    if (requisicao.session?.logado) {
        proximo();
    } else {
        resposta.redirect("/login");
    }
}


app.get("/login", (requisicao, resposta) => {
    const ultimoAcesso = requisicao.cookies?.ultimoAcesso || "Nunca acessou";

    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Login</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body class="d-flex align-items-center py-4 bg-body-tertiary">
                <div class="container w-50">
                    <main class="form-signin w-100 m-auto">
                        <form action="/login" method="POST">
                            <h1 class="h3 mb-3 fw-normal">Por favor, faça o login</h1>
                            <div class="form-floating">
                                <input type="email" class="form-control" id="email" name="email" placeholder="nome@example.com">
                                <label for="email">Email</label>
                            </div>
                            <div class="form-floating">
                                <input type="password" class="form-control" id="senha" name="senha" placeholder="Senha">
                                <label for="senha">Senha</label>
                            </div>
                            <button class="btn btn-primary w-100 py-2 mt-2" type="submit">Login</button>
                        </form>
                        <p class="mt-5 mb-3 text-body-secondary">Último acesso: ${ultimoAcesso}</p>
                    </main>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGlyvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});

app.post("/login", (requisicao, resposta, proximo) => {
    const email = requisicao.body.email;
    const senha = requisicao.body.senha;

    if (email === "admin@teste.com.br" && senha === "admin") {
        requisicao.session.regenerate((erro) => {
            if (erro) {
                return proximo(erro);
            }

            requisicao.session.logado = true;
            requisicao.session.save((erroAoSalvar) => {
                if (erroAoSalvar) {
                    return proximo(erroAoSalvar);
                }

                const dataUltimoAcesso = new Date();
                resposta.cookie("ultimoAcesso", dataUltimoAcesso.toLocaleString(), {
                    ...cookieSecurityOptions,
                    maxAge: 1000 * 60 * 60 * 24 * 30
                });
                resposta.redirect("/");
            });
        });
    } else {
        resposta.write(`
            <html lang="pt-br">
                <head>
                    <meta charset="UTF-8">
                    <title>Login</title>
                    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
                </head>
                <body class="d-flex align-items-center py-4 bg-body-tertiary">
                    <div class="container w-50">
                        <main class="form-signin w-100 m-auto">
                            <form action="/login" method="POST">
                                <h1 class="h3 mb-3 fw-normal">Por favor, faça o login</h1>
                                <div class="form-floating">
                                    <input type="email" class="form-control" id="email" name="email" placeholder="nome@example.com">
                                    <label for="email">Email</label>
                                </div>
                                <div class="form-floating">
                                    <input type="password" class="form-control" id="senha" name="senha" placeholder="Senha">
                                    <label for="senha">Senha</label>
                                </div>
                                <span>
                                    <p class="text-danger">Email ou senha inválidos!</p>
                                </span>
                                <button class="btn btn-primary w-100 py-2 mt-2" type="submit">Login</button>
                            </form>
                        </main>
                    </div>
                    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGlyvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
                </body>
            </html>
        `);
        resposta.end();
    }
});

app.get("/logout", (requisicao, resposta, proximo) => {
    requisicao.session.destroy((erro) => {
        if (erro) {
            return proximo(erro);
        }

        resposta.clearCookie('connect.sid', cookieSecurityOptions);
        resposta.redirect("/login");
    });
});


app.get("/", estaAutenticado, (requisicao, resposta) => {
    const ultimoAcesso = requisicao.cookies?.ultimoAcesso || "Não disponível";

    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Menu do sistema</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
    `);
    resposta.write(`
            <nav class="navbar navbar-expand-lg bg-body-tertiary">
                <div class="container-fluid">
                    <a class="navbar-brand" href="/">Menu</a>
                    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarSupportedContent">
                        <span class="navbar-toggler-icon"></span>
                    </button>
                    <div class="collapse navbar-collapse" id="navbarSupportedContent">
                        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
                            <li class="nav-item dropdown">
                                <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
                                    Cadastro
                                </a>
                                <ul class="dropdown-menu">
                                    <li><a class="dropdown-item" href="/cadastroUsuario">Usuário</a></li>
                                    <li><hr class="dropdown-divider"></li>
                                    <li><a class="dropdown-item" href="/listaUsuarios">Listar Usuários</a></li>
                                </ul>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" href="/batepapo">Bate-papo</a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link" href="/logout">Logout</a>
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>
    `);
    resposta.write(`
            <div class="container mt-5">
                <h1>Bem-vindo ao sistema de Bate-papo!</h1>
                <p class="text-muted">Último acesso: ${ultimoAcesso}</p>
            </div>
            <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGlyvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});


app.get("/cadastroUsuario", estaAutenticado, (requisicao, resposta) => {
    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Cadastro de Usuário</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
                <div class="container mt-5">
                    <form method="POST" action="/cadastrarUsuario" class="row gy-2 gx-3 align-items-center border p-3">
                        <legend>
                            <h3>Cadastro de Usuário</h3>
                        </legend>
                        <div class="row">
                            <label class="colFormLabel" for="nome">Nome</label>
                            <input type="text" class="form-control" id="nome" name="nome">
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="dataNascimento">Data de Nascimento</label>
                            <input type="date" class="form-control" id="dataNascimento" name="dataNascimento">
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="nickname">Nickname / Apelido</label>
                            <input type="text" class="form-control" id="nickname" name="nickname">
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="assunto">Assunto Preferido</label>
                            <select class="form-select mb-3" id="assunto" name="assunto">
                                <option value="" selected>Selecione o assunto preferido</option>
                                <option value="Futebol">Futebol</option>
                                <option value="Games">Games</option>
                                <option value="Carros">Carros</option>
                                <option value="Musica">Música</option>
                                <option value="Tecnologia">Tecnologia</option>
                                <option value="Cinema">Cinema</option>
                            </select>
                        </div>
                        <div class="row">
                            <button type="submit" class="btn btn-primary">Cadastrar Usuário</button>
                        </div>
                    </form>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});

app.post("/cadastrarUsuario", estaAutenticado, (requisicao, resposta) => {
    const nome = requisicao.body.nome;
    const dataNascimento = requisicao.body.dataNascimento;
    const nickname = requisicao.body.nickname;
    const assunto = requisicao.body.assunto;

    if (!nome || !dataNascimento || !nickname || !assunto) {

        let html = `
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Cadastro de Usuário</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
                <div class="container mt-5">
                    <form method="POST" action="/cadastrarUsuario" class="row gy-2 gx-3 align-items-center border p-3">
                        <legend>
                            <h3>Cadastro de Usuário</h3>
                        </legend>
                        <div class="row">
                            <label class="colFormLabel" for="nome">Nome</label>
                            <input type="text" class="form-control" id="nome" name="nome" value="${nome}">`;
                        if (!nome) {
                            html += `<div class="alert alert-danger" role="alert">Por favor informe o nome.</div>`;
                        }
                        html += `
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="dataNascimento">Data de Nascimento</label>
                            <input type="date" class="form-control" id="dataNascimento" name="dataNascimento" value="${dataNascimento}">`;
                        if (!dataNascimento) {
                            html += `<div class="alert alert-danger" role="alert">Por favor informe a data de nascimento.</div>`;
                        }
                        html += `
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="nickname">Nickname / Apelido</label>
                            <input type="text" class="form-control" id="nickname" name="nickname" value="${nickname}">`;
                        if (!nickname) {
                            html += `<div class="alert alert-danger" role="alert">Por favor informe o nickname.</div>`;
                        }
                        html += `
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="assunto">Assunto Preferido</label>
                            <select class="form-select mb-3" id="assunto" name="assunto">`;
                            if (!assunto) {
                                html += `<option value="" selected>Selecione o assunto preferido</option>`;
                            } else {
                                html += `<option value="">Selecione o assunto preferido</option>`;
                            }
                            if (assunto == "Futebol") { html += `<option value="Futebol" selected>Futebol</option>`; }
                            else { html += `<option value="Futebol">Futebol</option>`; }
                            if (assunto == "Games") { html += `<option value="Games" selected>Games</option>`; }
                            else { html += `<option value="Games">Games</option>`; }
                            if (assunto == "Carros") { html += `<option value="Carros" selected>Carros</option>`; }
                            else { html += `<option value="Carros">Carros</option>`; }
                            if (assunto == "Musica") { html += `<option value="Musica" selected>Música</option>`; }
                            else { html += `<option value="Musica">Música</option>`; }
                            if (assunto == "Tecnologia") { html += `<option value="Tecnologia" selected>Tecnologia</option>`; }
                            else { html += `<option value="Tecnologia">Tecnologia</option>`; }
                            if (assunto == "Cinema") { html += `<option value="Cinema" selected>Cinema</option>`; }
                            else { html += `<option value="Cinema">Cinema</option>`; }
                            html += `</select>`;
                        if (!assunto) {
                            html += `<div class="alert alert-danger" role="alert">Por favor selecione o assunto preferido.</div>`;
                        }
                        html += `
                        </div>
                        <div class="row">
                            <button type="submit" class="btn btn-primary">Cadastrar Usuário</button>
                        </div>
                    </form>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>`;

        resposta.write(html);
        resposta.end();

    } else {
        listaUsuarios.push({
            "nome": nome,
            "dataNascimento": dataNascimento,
            "nickname": nickname,
            "assunto": assunto
        });
        resposta.redirect("/listaUsuarios");
    }
});

app.get("/listaUsuarios", estaAutenticado, (requisicao, resposta) => {
    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Lista de Usuários</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
                <div class="container mt-5">
                    <table class="table table-striped table-hover">
                        <thead>
                            <tr>
                                <th scope="col">Id</th>
                                <th scope="col">Nome</th>
                                <th scope="col">Data de Nasc.</th>
                                <th scope="col">Nickname</th>
                                <th scope="col">Assunto Preferido</th>
                            </tr>
                        </thead>
                        <tbody>
    `);
    for (let i = 0; i < listaUsuarios.length; i++) {
        const usuario = listaUsuarios[i];
        resposta.write(`
            <tr>
                <td>${i + 1}</td>
                <td>${usuario.nome}</td>
                <td>${usuario.dataNascimento}</td>
                <td>${usuario.nickname}</td>
                <td>${usuario.assunto}</td>
            </tr>
        `);
    }
    resposta.write(`
                        </tbody>
                    </table>
                    <a href="/cadastroUsuario" class="btn btn-primary">Continuar cadastrando...</a>
                    <a href="/" class="btn btn-secondary">Voltar ao Menu</a>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});


app.get("/batepapo", estaAutenticado, (requisicao, resposta) => {
    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Bate-papo - Escolha o Assunto</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
                <div class="container mt-5">
                    <form method="GET" action="/batepapo/sala" class="row gy-2 gx-3 align-items-center border p-3">
                        <legend>
                            <h3>Bate-papo</h3>
                        </legend>
                        <div class="row">
                            <label class="colFormLabel" for="assunto">Escolha o assunto</label>
                            <select class="form-select mb-3" id="assunto" name="assunto">
                                <option value="" selected>Selecione o assunto</option>
                                <option value="Futebol">Futebol</option>
                                <option value="Games">Games</option>
                                <option value="Carros">Carros</option>
                                <option value="Musica">Música</option>
                                <option value="Tecnologia">Tecnologia</option>
                                <option value="Cinema">Cinema</option>
                            </select>
                        </div>
                        <div class="row">
                            <button type="submit" class="btn btn-primary">Entrar na Sala</button>
                        </div>
                    </form>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});

app.get("/batepapo/sala", estaAutenticado, (requisicao, resposta) => {
    const assunto = requisicao.query.assunto;

    if (!assunto) {
        resposta.redirect("/batepapo");
        return;
    }

    var usuariosDoAssunto = [];
    for (let i = 0; i < listaUsuarios.length; i++) {
        if (listaUsuarios[i].assunto === assunto) {
            usuariosDoAssunto.push(listaUsuarios[i]);
        }
    }

    var mensagensDoAssunto = [];
    for (let i = 0; i < listaMensagens.length; i++) {
        if (listaMensagens[i].assunto === assunto) {
            mensagensDoAssunto.push(listaMensagens[i]);
        }
    }

    resposta.write(`
        <html lang="pt-br">
            <head>
                <meta charset="UTF-8">
                <title>Bate-papo - ${assunto}</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
            </head>
            <body>
                <div class="container mt-5">
                    <h3>Bate-papo: ${assunto}</h3>
                    <table class="table table-striped table-hover mt-3">
                        <thead>
                            <tr>
                                <th scope="col">Usuário</th>
                                <th scope="col">Mensagem</th>
                                <th scope="col">Data e Hora</th>
                            </tr>
                        </thead>
                        <tbody>
    `);
    for (let i = 0; i < mensagensDoAssunto.length; i++) {
        const msg = mensagensDoAssunto[i];
        resposta.write(`
            <tr>
                <td>${msg.usuario}</td>
                <td>${msg.mensagem}</td>
                <td>${msg.dataHora}</td>
            </tr>
        `);
    }
    resposta.write(`
                        </tbody>
                    </table>
                    <form method="POST" action="/postarMensagem" class="row gy-2 gx-3 align-items-center border p-3 mt-3">
                        <legend>
                            <h5>Nova Mensagem</h5>
                        </legend>
                        <input type="hidden" name="assunto" value="${assunto}">
                        <div class="row">
                            <label class="colFormLabel" for="usuario">Usuário</label>
                            <select class="form-select mb-3" id="usuario" name="usuario">
                                <option value="" selected>Selecione o usuário</option>
    `);
    for (let i = 0; i < usuariosDoAssunto.length; i++) {
        const u = usuariosDoAssunto[i];
        resposta.write(`<option value="${u.nome}">${u.nome}</option>`);
    }
    resposta.write(`
                            </select>
                        </div>
                        <div class="row">
                            <label class="colFormLabel" for="mensagem">Mensagem</label>
                            <input type="text" class="form-control" id="mensagem" name="mensagem">
                        </div>
                        <div class="row mt-2">
                            <button type="submit" class="btn btn-primary">Enviar Mensagem</button>
                        </div>
                    </form>
                    <a href="/batepapo" class="btn btn-secondary mt-3">Trocar de Sala</a>
                    <a href="/" class="btn btn-secondary mt-3">Voltar ao Menu</a>
                </div>
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
            </body>
        </html>
    `);
    resposta.end();
});

app.post("/postarMensagem", estaAutenticado, (requisicao, resposta) => {
    const usuario = requisicao.body.usuario;
    const mensagem = requisicao.body.mensagem;
    const assunto = requisicao.body.assunto;

    var usuariosDoAssunto = [];
    for (let i = 0; i < listaUsuarios.length; i++) {
        if (listaUsuarios[i].assunto === assunto) {
            usuariosDoAssunto.push(listaUsuarios[i]);
        }
    }

    var mensagensDoAssunto = [];
    for (let i = 0; i < listaMensagens.length; i++) {
        if (listaMensagens[i].assunto === assunto) {
            mensagensDoAssunto.push(listaMensagens[i]);
        }
    }

    if (!usuario || !mensagem) {

        resposta.write(`
            <html lang="pt-br">
                <head>
                    <meta charset="UTF-8">
                    <title>Bate-papo - ${assunto}</title>
                    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-sRIl4kxILFvY47J16cr9ZwB07vP4J8+LH7qKQnuqkuIAvNWLzeN8tE5YBujZqJLB" crossorigin="anonymous">
                </head>
                <body>
                    <div class="container mt-5">
                        <h3>Bate-papo: ${assunto}</h3>
                        <table class="table table-striped table-hover mt-3">
                            <thead>
                                <tr>
                                    <th scope="col">Usuário</th>
                                    <th scope="col">Mensagem</th>
                                    <th scope="col">Data e Hora</th>
                                </tr>
                            </thead>
                            <tbody>
        `);
        for (let i = 0; i < mensagensDoAssunto.length; i++) {
            const msg = mensagensDoAssunto[i];
            resposta.write(`
                <tr>
                    <td>${msg.usuario}</td>
                    <td>${msg.mensagem}</td>
                    <td>${msg.dataHora}</td>
                </tr>
            `);
        }
        resposta.write(`
                            </tbody>
                        </table>
                        <form method="POST" action="/postarMensagem" class="row gy-2 gx-3 align-items-center border p-3 mt-3">
                            <legend>
                                <h5>Nova Mensagem</h5>
                            </legend>
                            <input type="hidden" name="assunto" value="${assunto}">
                            <div class="row">
                                <label class="colFormLabel" for="usuario">Usuário</label>
                                <select class="form-select mb-3" id="usuario" name="usuario">
                                    <option value="" selected>Selecione o usuário</option>
        `);
        for (let i = 0; i < usuariosDoAssunto.length; i++) {
            const u = usuariosDoAssunto[i];
            if (u.nome === usuario) {
                resposta.write(`<option value="${u.nome}" selected>${u.nome}</option>`);
            } else {
                resposta.write(`<option value="${u.nome}">${u.nome}</option>`);
            }
        }
        resposta.write(`
                                </select>`);
        if (!usuario) {
            resposta.write(`<div class="alert alert-danger" role="alert">Por favor selecione um usuário.</div>`);
        }
        resposta.write(`
                            </div>
                            <div class="row">
                                <label class="colFormLabel" for="mensagem">Mensagem</label>
                                <input type="text" class="form-control" id="mensagem" name="mensagem" value="${mensagem}">
        `);
        if (!mensagem) {
            resposta.write(`<div class="alert alert-danger" role="alert">Por favor escreva uma mensagem.</div>`);
        }
        resposta.write(`
                            </div>
                            <div class="row mt-2">
                                <button type="submit" class="btn btn-primary">Enviar Mensagem</button>
                            </div>
                        </form>
                        <a href="/batepapo" class="btn btn-secondary mt-3">Trocar de Sala</a>
                        <a href="/" class="btn btn-secondary mt-3">Voltar ao Menu</a>
                    </div>
                    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.bundle.min.js" integrity="sha384-FKyoEForCGluvwx9Hj09JcYn3nv7wiPVlz7YYwJrWVcXK/BmnVDxM+D2scQbITxI" crossorigin="anonymous"></script>
                </body>
            </html>
        `);
        resposta.end();

    } else {
        const dataHora = new Date();
        listaMensagens.push({
            "usuario": usuario,
            "mensagem": mensagem,
            "assunto": assunto,
            "dataHora": dataHora.toLocaleString()
        });
        resposta.redirect(`/batepapo/sala?assunto=${assunto}`);
    }
});

app.listen(porta, host, () => {
    console.log(`Servidor rodando em http://${host}:${porta}`);
});