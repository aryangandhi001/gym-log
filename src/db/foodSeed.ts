import type { Food, FoodState, FoodUnit, Meal, Nutrients, Unit } from './types';

export const SEED_MEALS: Meal[] = ['Breakfast', 'Lunch', 'Pre-workout', 'Post-workout', 'Snacks', 'Dinner']
  .map((name, order) => ({ id: name.toLowerCase(), name, order, hidden: false }));

type Row = [kcal: number | null, protein: number | null, carbs: number | null, fat: number | null];
interface Extra {
  brand?: string;
  state?: FoodState;
  base?: 'g' | 'ml';
  per?: number;
  units?: FoodUnit[];
  usual?: [number, Unit];
  egg?: boolean;
}

/** Fibre was not in my list, so it stays empty until a better source fills it. */
const values = ([kcal, protein, carbs, fat]: Row): Nutrients => ({ kcal, protein, carbs, fat, fibre: null });

const make = (trust: 'label' | 'estimate', source: string) =>
  (id: string, name: string, aliases: string, row: Row, x: Extra = {}): Food => {
    const base = x.base ?? 'g';
    const [amount, unit] = x.usual ?? [100, base];
    return {
      id, name, aliases: aliases ? aliases.split(', ') : [], base, per: x.per ?? 100, values: values(row),
      units: x.units ?? [], usual: { amount, unit }, source, trust, diet: x.egg ? 'egg' : 'veg',
      ...(x.brand && { brand: x.brand }), ...(x.state && { state: x.state }),
    };
  };

const label = make('label', 'Product label or listing');
const typical = make('estimate', 'Typical value');

const u = (unit: Unit, size: number): FoodUnit => ({ unit, size });
/** A weight I looked up as typical, not one from my list. */
const about = (unit: Unit, size: number): FoodUnit => ({ unit, size, about: true });
const MILK = [u('glass', 250), u('cup', 240)];

export const SEED_FOODS: Food[] = [
  label('amul-malai-paneer', 'Amul Malai Paneer', 'cottage cheese, panir', [323, 20, 4.5, 25], { brand: 'Amul', state: 'raw' }),
  label('amul-hp-paneer', 'Amul High Protein Paneer', 'cottage cheese, panir', [170, 25, null, 6], { brand: 'Amul', state: 'raw' }),
  label('amul-taaza', 'Amul Taaza toned milk', 'doodh, dudh', [58, 3, 4.8, 3], { brand: 'Amul', base: 'ml', units: MILK, usual: [1, 'glass'] }),
  label('amul-gold-pouch', 'Amul Gold milk, pouch', 'doodh, dudh, full cream', [86, 3.1, 5, 6], { brand: 'Amul', units: [about('glass', 257)], usual: [1, 'glass'] }),
  label('amul-gold-carton', 'Amul Gold milk, carton', 'doodh, dudh, full cream', [71, 3, 4.7, 4.5], { brand: 'Amul', base: 'ml', units: MILK, usual: [1, 'glass'] }),
  label('amul-hp-milk', 'Amul High Protein Milk', 'doodh, dudh', [225, 35, null, null], { brand: 'Amul', base: 'ml', per: 250, units: [u('pack', 250)], usual: [1, 'pack'] }),
  label('amul-hp-buttermilk', 'Amul High Protein Buttermilk', 'chaas, chhach, mattha', [108, 15, null, null], { brand: 'Amul', base: 'ml', per: 200, units: [u('pack', 200)], usual: [1, 'pack'] }),
  label('amul-hp-dahi', 'Amul High Protein Dahi', 'curd, yogurt, yoghurt', [null, 25, null, null], { brand: 'Amul', per: 400, units: [u('pack', 400)] }),
  label('amul-whey', 'Amul Whey Protein, plain', 'protein powder', [null, 25, null, null], { brand: 'Amul', per: 32, units: [u('sachet', 32)], usual: [1, 'sachet'] }),
  label('pintola-hp-oats', 'Pintola High Protein Oats, dark chocolate', 'oatmeal, jai', [392, 25, 54.6, 8], { brand: 'Pintola', state: 'dry', usual: [75, 'g'] }),

  typical('whole-egg', 'Whole egg', 'anda, ande, eggs', [72, 6.5, 0.4, 5], { per: 50, units: [u('piece', 50)], usual: [1, 'piece'], egg: true }),
  typical('egg-white', 'Egg white', 'anda, safedi', [17, 3.6, 0.2, 0], { per: 33, units: [u('piece', 33)], usual: [1, 'piece'], egg: true }),
  typical('soya-chunks', 'Soya chunks', 'soyabean, soybean, soy, nutrela, meal maker, nutri', [345, 52, 33, 0.5], { state: 'dry', usual: [25, 'g'] }),
  typical('tofu', 'Tofu, firm', 'soya paneer, soy paneer, bean curd', [144, 17, 3, 9]),
  typical('curd', 'Curd, toned milk', 'dahi, yogurt, yoghurt, thayir, perugu, mosaru', [60, 3.1, 4.5, 3], { units: [about('katori', 155)], usual: [1, 'katori'] }),
  typical('greek-yogurt', 'Greek yogurt, plain', 'yoghurt, hung curd, dahi', [95, 8, 4, 5], { units: [about('katori', 155)] }),
  typical('whey', 'Whey concentrate', 'protein powder, shake', [125, 24, 3, 2], { per: 32, units: [u('scoop', 32)], usual: [1, 'scoop'] }),
  typical('rolled-oats', 'Rolled oats', 'oatmeal, jai, porridge', [380, 13, 67, 7], { state: 'dry', units: [about('cup', 80)], usual: [50, 'g'] }),
  typical('dal', 'Dal, before tadka', 'daal, dhal, lentils, toor, arhar, moong, masoor, pappu, varan', [120, 7, 20, 1], { state: 'cooked', per: 150, units: [u('katori', 150)], usual: [1, 'katori'] }),
  typical('rajma-chole', 'Rajma or chole', 'chana, chhole, chickpea, kidney beans, kabuli', [180, 10, 29, 2], { state: 'cooked', per: 150, units: [u('katori', 150)], usual: [1, 'katori'] }),
  typical('moong-sprouts', 'Moong sprouts', 'mung, ankurit, sprouted', [30, 3, 6, 0.2], { state: 'raw', units: [about('katori', 65)] }),
  typical('roasted-chana', 'Roasted chana', 'bhuna chana, chickpea, chickpeas, gram, futana', [370, 20, 58, 6], { usual: [30, 'g'] }),
  typical('sattu', 'Sattu', 'roasted gram flour, chana', [390, 21, 62, 6], { usual: [30, 'g'] }),
  typical('besan', 'Besan', 'gram flour, chickpea flour, chana', [385, 22, 58, 7], { state: 'dry', usual: [30, 'g'] }),
  typical('peanuts', 'Peanuts', 'moongphali, mungfali, groundnut, singdana', [567, 26, 16, 49], { usual: [30, 'g'] }),
  typical('peanut-butter', 'Peanut butter, plain', 'pb, moongphali', [95, 4, 3, 8], { per: 16, units: [u('tbsp', 16), about('tsp', 5.3)], usual: [1, 'tbsp'] }),
  typical('almonds', 'Almonds', 'badam', [70, 2.5, 2.5, 6], { per: 12, units: [u('piece', 1.2)], usual: [10, 'piece'] }),
  typical('roti', 'Roti, no ghee', 'chapati, phulka, fulka, chapatti, rotli, poli', [100, 3, 20, 0.7], { per: 35, units: [u('piece', 35)], usual: [2, 'piece'] }),
  typical('rice', 'Rice', 'chawal, bhaat, bhat, sadam, annam', [130, 2.7, 28, 0.3], { state: 'cooked', units: [about('katori', 100)], usual: [1, 'katori'] }),
  typical('idli', 'Idli', 'idly, iddli', [55, 1.8, 11, 0.3], { per: 40, units: [u('piece', 40)], usual: [2, 'piece'] }),
  typical('poha', 'Poha', 'pohe, flattened rice, chivda, aval, atukulu', [150, 2.8, 25, 4], { state: 'cooked', units: [about('katori', 100)] }),
  typical('banana', 'Banana, medium', 'kela', [105, 1.3, 27, 0.4], { per: 118, units: [about('piece', 118)], usual: [1, 'piece'] }),
  typical('apple', 'Apple, medium', 'seb', [95, 0.5, 25, 0.3], { per: 182, units: [about('piece', 182)], usual: [1, 'piece'] }),
  typical('oil', 'Oil', 'tel, cooking oil, sunflower, mustard, groundnut', [45, 0, 0, 5], { base: 'ml', per: 5, units: [u('tsp', 5), u('tbsp', 15)], usual: [1, 'tsp'] }),
  typical('ghee', 'Ghee', 'clarified butter, desi ghee, toop', [45, 0, 0, 5], { per: 5, units: [u('tsp', 5), u('tbsp', 15)], usual: [1, 'tsp'] }),
];
