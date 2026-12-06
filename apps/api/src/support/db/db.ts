// Unico lugar donde se importa @prisma/client. Se agrega aqui lo que el resto del codigo necesite.

/** Cliente y espacio de nombres de Prisma (`Prisma.UserWhereInput`, `Prisma.TransactionClient`...). */
export { Prisma, PrismaClient } from '@prisma/client';

/** Enums del esquema (`prisma/schema/*.prisma`). */
export {
  BlockType,
  CatalogItemKind,
  CatalogItemStatus,
  FootprintKind,
  MediaVisibility,
  OrderFulfillment,
  OrderStatus,
  PasskeyChallengeKind,
  PaymentReportStatus,
  Role,
  SiteStatus,
  UserStatus,
  VerificationType,
} from '@prisma/client';

/** Modelos del esquema. */
export type {
  BlockRule,
  CatalogCategory,
  CatalogItem,
  CatalogItemImage,
  CatalogVariant,
  Customer,
  DeliveryZone,
  Lead,
  MediaAsset,
  Order,
  OrderItem,
  PasskeyCredential,
  PaymentMethod,
  PaymentMethodType,
  PaymentReport,
  Plan,
  Site,
  SiteLocation,
  SitePage,
  SiteSection,
  Template,
  User,
} from '@prisma/client';
