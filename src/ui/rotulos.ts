import type { TipoDado } from '../tipos'

export const ROTULOS: Record<TipoDado, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  RG: 'RG',
  CNH: 'CNH',
  PIS: 'PIS/PASEP/NIT',
  TITULO_ELEITOR: 'Título de eleitor',
  TELEFONE: 'Telefone',
  EMAIL: 'E-mail',
  CEP: 'CEP',
  CARTAO: 'Cartão',
  PIX: 'Chave PIX / identificador',
  CONTA_BANCARIA: 'Conta bancária',
  DATA_NASCIMENTO: 'Data',
  NOME: 'Nome',
  IP: 'Endereço IP',
  COORDENADA: 'Localização',
  MANUAL: 'Marcado por você',
}
