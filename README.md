# Pink Games

Plataforma com Jogo de Digitação, Termo e STOP multiplayer em tempo real.

## Executar

```bash
npm install
npm start
```

Acesse `http://localhost:3000`.

## Stop multiplayer

- Crie uma sala ou entre com o código exibido pelo administrador.
- Configure público/privado, senha, limite visual, rodadas, tempo e categorias.
- Use o botão STOP para encerrar imediatamente para todos.
- Avalie as respostas por 10 pontos (válida), 5 pontos (repetida) ou 0 pontos (inválida).

A comunicação usa WebSocket, sincronizando jogadores, letras, cronômetro, respostas, votos e classificação.
