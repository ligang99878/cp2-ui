import { Module } from '@nestjs/common';
import { CharacteristicsModule } from './characteristics/characteristics.module';
import { CharacteristicOptionsModule } from './characteristic-options/characteristic-options.module';
import { CharBindingsModule } from './char-bindings/char-bindings.module';

/**
 * MetadataEngineModule — EAV 元数据引擎根模块（root module of the EAV metadata engine）
 *
 * 平台级能力：EAV 不属于任何业务域，支持全系统所有业务对象的扩展属性配置。
 *
 * 聚合（aggregate）：
 *   - CharacteristicsModule         特征定义（characteristic definitions）
 *   - CharacteristicOptionsModule   特征选项（enum option values）
 *   - CharBindingsModule            特征绑定与特征值（assignment + value）
 *
 * 业务域 import MetadataEngineModule 即可获取完整 EAV 能力。
 * 平台写权限断言通过 INDUSTRY_FILTER_PROVIDER token 注入（可选，行业模型已移除，勿用行业过滤方法）。
 */
@Module({
  imports: [CharacteristicsModule, CharacteristicOptionsModule, CharBindingsModule],
  exports: [CharacteristicsModule, CharacteristicOptionsModule, CharBindingsModule],
})
export class MetadataEngineModule {}
