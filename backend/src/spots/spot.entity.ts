import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('spots')
export class Spot {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ name: 'host_id', type: 'bigint' })
  hostId: string;

  @Column({ type: 'varchar', length: 20 })
  category: string;

  @Column({ name: 'place_id', type: 'bigint' })
  placeId: string;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt: Date | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  title: string | null;

  @Column({ name: 'max_people', type: 'smallint' })
  maxPeople: number;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'auto_accept', type: 'boolean', default: false })
  autoAccept: boolean;

  @Column({ type: 'varchar', length: 10, default: 'OPEN' })
  status: string;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
}
