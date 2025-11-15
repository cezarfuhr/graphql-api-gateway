# Contribuindo para o GraphQL API Gateway

Obrigado por considerar contribuir para o projeto! Este documento fornece diretrizes para contribuições.

## Código de Conduta

Seja respeitoso e profissional em todas as interações.

## Como Contribuir

### Reportando Bugs

Ao reportar um bug, inclua:
- Descrição clara do problema
- Passos para reproduzir
- Comportamento esperado vs. atual
- Screenshots se aplicável
- Versão do Node.js e ambiente

### Sugerindo Features

Para sugerir novas features:
- Descreva claramente a feature
- Explique o caso de uso
- Considere o impacto na API existente
- Forneça exemplos de uso

### Pull Requests

1. Fork o repositório
2. Crie uma branch para sua feature (`git checkout -b feature/MinhaFeature`)
3. Faça commit das mudanças (`git commit -m 'Adiciona MinhaFeature'`)
4. Push para a branch (`git push origin feature/MinhaFeature`)
5. Abra um Pull Request

### Diretrizes de Código

- Use TypeScript
- Siga as convenções de código existentes
- Adicione testes para novas features
- Mantenha a cobertura de testes acima de 80%
- Execute `npm run lint` e corrija problemas
- Execute `npm run format` antes de commitar
- Adicione comentários para lógica complexa
- Atualize a documentação quando necessário

### Commits

Use mensagens de commit claras e descritivas:
- `feat:` para novas features
- `fix:` para correções de bugs
- `docs:` para mudanças na documentação
- `test:` para adicionar ou modificar testes
- `refactor:` para refatoração de código
- `chore:` para tarefas de manutenção

Exemplos:
```
feat: adiciona rate limiting ao gateway
fix: corrige cache race condition no Redis
docs: atualiza exemplos de queries no README
```

### Testes

- Escreva testes unitários para novas features
- Execute `npm test` antes de submeter PR
- Garanta que todos os testes passam
- Mantenha cobertura de código acima de 80%

### Documentação

- Atualize README.md se necessário
- Adicione JSDoc para funções públicas
- Documente mudanças na API
- Adicione exemplos de uso

## Desenvolvimento Local

1. Clone o repositório
2. Instale dependências: `npm install`
3. Inicie Redis: `docker run -d -p 6379:6379 redis:7-alpine`
4. Execute em modo dev: `npm run dev`
5. Execute testes: `npm test`

## Estrutura do Projeto

```
graphql-api-gateway/
├── services/          # Microserviços
│   ├── gateway/      # API Gateway
│   ├── backend/      # Backend subgraph
│   └── frontend/     # Frontend subgraph
├── packages/         # Pacotes compartilhados
│   └── shared/       # Utilities
├── monitoring/       # Configurações de monitoramento
└── tests/           # Testes de integração
```

## Questões?

Se tiver dúvidas, abra uma issue ou entre em contato com os mantenedores.

Obrigado por contribuir!
