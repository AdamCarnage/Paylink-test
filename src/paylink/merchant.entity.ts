import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('merchants')
export class Merchant {
  @PrimaryColumn()
  id: string;

  @Column()
  name: string;

  @Column({ type: 'integer', default: 0 })
  balance: number;
}
