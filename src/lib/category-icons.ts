import {
  Banknote,
  BookOpen,
  BriefcaseBusiness,
  Bus,
  CarFront,
  CircleDollarSign,
  Coffee,
  CreditCard,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  PawPrint,
  Plane,
  ReceiptText,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Stethoscope,
  Tag,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const categoryIconCatalog = [
  { key: 'shopping-cart', name: 'Compras', description: 'Supermercado, mercado e compras em geral.', icon: ShoppingCart },
  { key: 'basket', name: 'Cesta de compras', description: 'Alternativa para compras e supermercado.', icon: ShoppingBasket },
  { key: 'utensils', name: 'Alimentação', description: 'Restaurantes, refeições e alimentação.', icon: Utensils },
  { key: 'coffee', name: 'Café', description: 'Cafés, lanches e pequenas refeições.', icon: Coffee },
  { key: 'house', name: 'Moradia', description: 'Aluguel, contas da casa e manutenção.', icon: House },
  { key: 'car-front', name: 'Carro', description: 'Combustível, manutenção e despesas com carro.', icon: CarFront },
  { key: 'bus', name: 'Transporte', description: 'Ônibus, metrô e transporte público.', icon: Bus },
  { key: 'wallet', name: 'Carteira', description: 'Finanças pessoais e saldo disponível.', icon: Wallet },
  { key: 'banknote', name: 'Dinheiro', description: 'Pagamentos em dinheiro e valores recebidos.', icon: Banknote },
  { key: 'credit-card', name: 'Cartão', description: 'Despesas e pagamentos com cartão.', icon: CreditCard },
  { key: 'circle-dollar-sign', name: 'Dinheiro', description: 'Receitas, despesas e valores em geral.', icon: CircleDollarSign },
  { key: 'briefcase-business', name: 'Trabalho', description: 'Despesas profissionais e atividades de trabalho.', icon: BriefcaseBusiness },
  { key: 'laptop', name: 'Tecnologia', description: 'Eletrônicos, software e serviços digitais.', icon: Laptop },
  { key: 'receipt-text', name: 'Contas', description: 'Boletos, faturas e contas recorrentes.', icon: ReceiptText },
  { key: 'heart-pulse', name: 'Saúde', description: 'Bem-estar, consultas e cuidados pessoais.', icon: HeartPulse },
  { key: 'stethoscope', name: 'Consultas médicas', description: 'Médicos, exames e despesas de saúde.', icon: Stethoscope },
  { key: 'paw-print', name: 'Pets', description: 'Alimentação e cuidados com animais.', icon: PawPrint },
  { key: 'book-open', name: 'Educação', description: 'Livros, cursos e materiais de estudo.', icon: BookOpen },
  { key: 'graduation-cap', name: 'Cursos', description: 'Mensalidades, cursos e formação.', icon: GraduationCap },
  { key: 'gamepad-2', name: 'Lazer', description: 'Jogos, entretenimento e diversão.', icon: Gamepad2 },
  { key: 'shirt', name: 'Vestuário', description: 'Roupas, calçados e acessórios.', icon: Shirt },
  { key: 'plane', name: 'Viagens', description: 'Passagens, hospedagem e viagens.', icon: Plane },
  { key: 'dumbbell', name: 'Atividade física', description: 'Academia, esportes e exercícios.', icon: Dumbbell },
  { key: 'gift', name: 'Presentes', description: 'Presentes e comemorações.', icon: Gift },
  { key: 'tag', name: 'Categoria genérica', description: 'Use como opção geral ou sem uma categoria específica.', icon: Tag },
] satisfies { key: string; name: string; description: string; icon: LucideIcon }[];

const categoryIconsByKey = new Map(categoryIconCatalog.map(({ key, icon }) => [key, icon]));

export function getCategoryIcon(iconKey?: string | null): LucideIcon {
  return categoryIconsByKey.get(iconKey?.trim() ?? '') ?? Tag;
}

export function isCategoryIconKey(iconKey: string): boolean {
  return categoryIconsByKey.has(iconKey.trim());
}
