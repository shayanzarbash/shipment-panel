export interface ApiErrorDto {
  code: string;
  message: string;
  field?: string;
  details?: Record<string, unknown>;
}

export interface ApiEnvelopeDto<TData> {
  data: TData;
  meta?: ApiMetaDto;
}

export interface ApiMetaDto {
  requestId?: string;
  timestamp?: string;
}

export interface ApiListDto<TItem> {
  items: TItem[];
  pageInfo: PageInfoDto;
  cursorInfo?: CursorPageInfoDto;
}

export interface PageInfoDto {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface CursorPageInfoDto {
  cursor?: string;
  nextCursor?: string;
  previousCursor?: string;
  limit: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiProblemDto {
  errors: ApiErrorDto[];
}
