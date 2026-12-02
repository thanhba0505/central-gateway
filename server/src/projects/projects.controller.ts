import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Param,
  Body,
  ConflictException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdminOrS2SGuard } from '../users/admin-or-s2s.guard';
import {
  CreateProjectDto,
  UpdateProjectStatusDto,
  UpsertProjectChannelsDto,
} from './dto/project.dto';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(AdminOrS2SGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all registered projects in Central Gateway' })
  async listProjects() {
    return this.prisma.project.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        channels: {
          orderBy: { eventType: 'asc' },
        },
      },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Register a new project in Central Gateway' })
  @ApiResponse({ status: 201, description: 'Project created successfully' })
  async createProject(@Body() dto: CreateProjectDto) {
    const slug = dto.slug.toLowerCase().trim();
    const existing = await this.prisma.project.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Project with slug '${slug}' already exists`);
    }

    try {
      return await this.prisma.project.create({
        data: {
          slug,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Project with slug '${slug}' already exists`);
      }
      throw error;
    }
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Toggle project active status' })
  async updateStatus(@Param('id') id: string, @Body() dto: UpdateProjectStatusDto) {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundException(`Project not found with id: ${id}`);
    }
    return this.prisma.project.update({
      where: { id },
      data: { isActive: dto.isActive },
    });
  }

  @Get(':slug/channels')
  @ApiOperation({ summary: 'List Slack channel mappings for a project' })
  async listProjectChannels(@Param('slug') slug: string) {
    const project = await this.prisma.project.findUnique({
      where: { slug: slug.toLowerCase().trim() },
      include: { channels: { orderBy: { eventType: 'asc' } } },
    });
    if (!project) {
      throw new NotFoundException(`Project not found with slug: ${slug}`);
    }
    return project.channels;
  }

  @Put(':slug/channels')
  @ApiOperation({ summary: 'Upsert Slack channel mappings for a project' })
  async upsertProjectChannels(@Param('slug') slug: string, @Body() dto: UpsertProjectChannelsDto) {
    const project = await this.prisma.project.findUnique({
      where: { slug: slug.toLowerCase().trim() },
    });
    if (!project) {
      throw new NotFoundException(`Project not found with slug: ${slug}`);
    }

    await this.prisma.$transaction(
      dto.channels.map((ch) =>
        this.prisma.channelMapping.upsert({
          where: {
            projectId_eventType: {
              projectId: project.id,
              eventType: ch.eventType,
            },
          },
          update: { channelId: ch.channelId },
          create: {
            projectId: project.id,
            eventType: ch.eventType,
            channelId: ch.channelId,
          },
        }),
      ),
    );

    return this.prisma.channelMapping.findMany({
      where: { projectId: project.id },
      orderBy: { eventType: 'asc' },
    });
  }
}
