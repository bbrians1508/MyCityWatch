
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { UpdateReportDto } from './dto/update-report.dto';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  create(createReportDto: CreateReportDto) {
    return this.prisma.report.create({
      data: {
        title: createReportDto.title,
        description: createReportDto.description,
        category: createReportDto.category,
        location: createReportDto.location,
        status: 'Pending',
      },
    });
  }

  findAll() {
    return this.prisma.report.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const report = await this.prisma.report.findUnique({
      where: { id },
    });

    if (!report) {
      throw new NotFoundException(`Report #${id} not found`);
    }

    return report;
  }

  async update(id: number, updateReportDto: UpdateReportDto) {
    await this.findOne(id);

    return this.prisma.report.update({
      where: { id },
      data: {
        title: updateReportDto.title,
        description: updateReportDto.description,
        category: updateReportDto.category,
        location: updateReportDto.location,
        status: updateReportDto.status,
      },
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.report.delete({
      where: { id },
    });
  }
}
