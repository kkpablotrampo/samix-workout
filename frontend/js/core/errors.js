/** Erro padronizado da aplicação (equivalente ao antigo AppError do backend). */
export class ApiError extends Error {
  constructor(message, status = 400, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  static validation(details) {
    return new ApiError('Dados inválidos.', 422, details);
  }

  static notFound(entity = 'Recurso') {
    return new ApiError(`${entity} não encontrado(a).`, 404);
  }

  /** Erro de rede (sem internet / servidor inacessível). */
  get isNetwork() {
    return this.status === 0;
  }
}
