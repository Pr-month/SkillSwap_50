import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { OAuthProvider } from '../oauth.enums';

@Entity('oauth_accounts')
@Unique('UQ_oauth_accounts_provider_provider_id', ['provider', 'providerId'])
@Index('IDX_oauth_accounts_user_id', ['userId'])
export class OAuthAccount {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_oauth_accounts_id' })
  id!: number;

  @Column()
  userId!: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_oauth_accounts_user_id',
  })
  user!: Relation<User>;

  @Column({ type: 'varchar', length: 50 })
  provider!: OAuthProvider;

  @Column({ type: 'varchar', length: 255 })
  providerId!: string;
}
