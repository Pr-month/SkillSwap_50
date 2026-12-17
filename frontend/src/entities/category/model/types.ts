export type ChildCategory = {
  id: number;
  name: string;
};

export type Category = {
  id: number;
  name: string;
  children: ChildCategory[];
};
