import { Skill } from "src/skills/entities/skill.entity";
import { AppDataSource } from "../data-source";
import { skillsData } from "./data/skills.seed.data";

export async function seedSkills() {
    await AppDataSource.initialize();
    AppDataSource.setOptions({ logging: false });

    const skillRepo = AppDataSource.getRepository(Skill);

    const skillCount = await skillRepo.count();

    if (skillCount > 0) {
        console.log('Пропуск сидинга навыков');
        return;
    }
    
    for (const newSkill of skillsData) {
        const createdSkill = skillRepo.create(newSkill);
        await skillRepo.save(createdSkill);
    }

    console.log('Сидинг навыков завершён');
}

seedSkills()
  .catch((error) => {
    console.log(error)
  }).finally(() => {
    if (AppDataSource.isInitialized) {
        AppDataSource.destroy();
    }
  })