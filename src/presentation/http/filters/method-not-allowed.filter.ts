import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpStatus,
    NotFoundException,
  } from '@nestjs/common';
  import { NestFastifyApplication } from '@nestjs/platform-fastify';
  import { FastifyReply, FastifyRequest } from 'fastify';
  import FindMyWay = require('find-my-way');
  
  @Catch(NotFoundException)
  export class MethodNotAllowedFilter implements ExceptionFilter {
    private readonly routeLookup = FindMyWay();
    private readonly pathMethods = new Map<string, Set<string>>();
  
    constructor(app: NestFastifyApplication) {
      const fastify = app.getHttpAdapter().getInstance();
  
      fastify.addHook('onRoute', (routeOptions) => {
        const methods = Array.isArray(routeOptions.method)
          ? routeOptions.method
          : [routeOptions.method];
  
        const allowed = this.pathMethods.get(routeOptions.url) ?? new Set<string>();
        methods.forEach((method) => allowed.add(method.toUpperCase()));
        this.pathMethods.set(routeOptions.url, allowed);
  
        if (!this.routeLookup.find('GET', routeOptions.url)) {
          this.routeLookup.on('GET', routeOptions.url, () => routeOptions.url);
        }
      });
    }
  
    catch(exception: NotFoundException, host: ArgumentsHost) {
      const ctx = host.switchToHttp();
      const request = ctx.getRequest<FastifyRequest>();
      const reply = ctx.getResponse<FastifyReply>();
  
      const cleanUrl = request.url.split('?')[0] || "";
      const matched = this.routeLookup.find('GET', cleanUrl);
  
      if (matched) {
        const routePattern = matched.handler({} as any, {} as any, {}, {}, {});
        const allowed = Array.from(this.pathMethods.get(routePattern) ?? []);
  
        return reply
          .code(HttpStatus.METHOD_NOT_ALLOWED)
          .header('Allow', allowed.join(', '))
          .send({
            statusCode: HttpStatus.METHOD_NOT_ALLOWED,
            message: `Method ${request.method} Not Allowed`,
            error: 'Method Not Allowed',
          });
      }
  
      return reply.code(HttpStatus.NOT_FOUND).send(exception.getResponse());
    }
  }