import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('cities')
export class City {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  state: string;

  @Column({ type: 'int' })
  population: number;
}