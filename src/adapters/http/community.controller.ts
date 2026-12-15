import { Body, Controller, Get, HttpCode, Inject, Post } from "@nestjs/common";
import { CommunityAlerts } from "../../application/community.js";

@Controller("v1/community")
export class CommunityController {
  constructor(@Inject(CommunityAlerts) private readonly community: CommunityAlerts) {}

  @Get("alerts")
  list() {
    return this.community.list();
  }

  @Post("submissions")
  @HttpCode(202)
  submit(@Body() input: unknown) {
    return this.community.submit(input);
  }
}
