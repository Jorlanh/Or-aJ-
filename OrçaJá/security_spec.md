# Security Specification — OrçaJá Firestore Rules

## 1. Data Invariants
1. **Isolamento por Prestador**: Todo registro em `/users/{userId}`, `/clients/{clientId}`, `/catalogItems/{itemId}` e `/proposals/{proposalId}` pertence a um único prestador (`userId == request.auth.uid`). Listagens (`allow list`) sempre exigem `request.auth != null && resource.data.userId == request.auth.uid`.
2. **Integridade de Cliente**: Um orçamento não pode ser criado sem um `clientId` existente pertencente ao mesmo prestador (`exists` + `get` em `/clients/{clientId}`).
3. **Somente os 6 Status Válidos**: `status` só pode assumir `'Rascunho'`, `'Enviada'`, `'Aguardando resposta'`, `'Aprovada'`, `'Recusada'` ou `'Expirada'`. "Retorno pendente" é um booleano (`pendingFollowUp`), nunca um status.
4. **Transições de Estado & Bloqueio Terminal**: Propostas em `'Aprovada'`, `'Recusada'` ou `'Expirada'` são imutáveis (bloqueio terminal). Alterações exigem criar nova versão.
5. **Segurança da Visão do Cliente (`/p/ID`)**:
   - Leitura pública (`allow get`) é permitida apenas por ID exato do documento e apenas quando `status != 'Rascunho'`. Listagem pública (`allow list`) é terminantemente bloqueada.
   - Escrita pública (`allow update` sem autenticação) é permitida apenas enquanto `status in ['Enviada', 'Aguardando resposta']`, restrita exclusivamente aos campos de resposta (`status`, `pendingFollowUp`, `clientResponse`, `clientNote`, `respondedAt`, `history`, `updatedAt`), impedindo alteração de itens, valores, cliente ou dono.

## 2. "Dirty Dozen" Payloads (Bloqueados com PERMISSION_DENIED)
1. **Identity Spoofing (Client)**: Criar `/clients/{id}` com `userId: "other-uid"` enquanto logado como `"user-a"`.
2. **Shadow Field Injection (CatalogItem)**: Criar `/catalogItems/{id}` incluindo campo extra `isAdmin: true`.
3. **ID Poisoning**: Ler/gravar `/proposals/{id}` com ID de 300 caracteres ou caracteres inválidos (`$bad/id`).
4. **Unverified Email Write**: Escrever em `/clients/{id}` com `request.auth.token.email_verified == false`.
5. **Cross-Owner Client Reference**: Criar proposta referenciando `clientId` pertencente a outro usuário.
6. **Discount Exceeding Subtotal**: Criar ou editar proposta com `discountAmount > subtotal` ou `total < 0`.
7. **Invalid Status Injection**: Criar proposta com `status: "Retorno pendente"` ou `"Concluida"`.
8. **State Shortcutting**: Criar proposta já como `"Aprovada"` diretamente (ou pular de `"Rascunho"` diretamente para `"Aprovada"`).
9. **Terminal State Mutation**: Atualizar valores ou status de proposta já `"Aprovada"`, `"Recusada"` ou `"Expirada"`.
10. **Public List Scraping**: Executar query `list` em `/proposals` sem autenticação ou sem filtro `userId == request.auth.uid`.
11. **Public Draft Read**: Executar `get` sem autenticação em proposta cujo `status == "Rascunho"`.
12. **Public Price Tampering**: Na Visão do Cliente (`/p/ID`, sem login), enviar `update` tentando alterar `total`, `items`, `discountAmount` ou `userId` junto com `clientResponse`.
