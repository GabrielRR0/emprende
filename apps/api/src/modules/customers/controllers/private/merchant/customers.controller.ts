import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestInfo } from '@/common/security/decorators';
import { MerchantGroup } from '@/common/security/groups';
import type { AuthUserContext, RequestContext } from '@/common/security/types';
import { CustomerParamsDto, CustomerSiteParamsDto, ListCustomersQueryDto } from '@/modules/customers/contracts/dto/customer.dto';
import type { CustomerDetailResource, CustomerListResource } from '@/modules/customers/contracts/resources';
import { CustomersService } from '@/modules/customers/services/customers.service';

/** Clientes del sitio (/api/sites/:siteId/customers). Solo lectura: se arman solos desde pedidos y mensajes. */
@MerchantGroup()
@ApiTags('sitios / clientes')
@Controller()
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  list(
    @Param() params: CustomerSiteParamsDto,
    @Query() query: ListCustomersQueryDto,
    @CurrentUser() user: AuthUserContext,
    @RequestInfo() ctx: RequestContext,
  ): Promise<CustomerListResource> {
    return this.customersService.list(user, params.siteId, query.after, query.q, ctx);
  }

  @Get(':customerId')
  one(@Param() params: CustomerParamsDto, @CurrentUser() user: AuthUserContext, @RequestInfo() ctx: RequestContext): Promise<CustomerDetailResource> {
    return this.customersService.one(user, params.siteId, params.customerId, ctx);
  }
}
