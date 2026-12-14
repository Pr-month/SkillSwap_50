import { seedSkills } from "./skills.seed";

export async function masterSeeding () {
    //Категории
    //Админ
    //Пользователи
    //Города
    await seedSkills();
}