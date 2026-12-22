<script lang="ts" setup>
import { useBlockchain, useFormatter, useStakingStore, useTxDialog } from '@/stores';
import { select } from '@/components/dynamic/index';
import type { PaginatedProposals } from '@/types';
import ProposalProcess from './ProposalProcess.vue';
import type { PropType } from 'vue';
import { computed, ref } from 'vue';
const dialog = useTxDialog();
defineProps({
  proposals: { type: Object as PropType<PaginatedProposals> },
});

const format = useFormatter();
const staking = useStakingStore();
const chain = useBlockchain();
function showType(v: string) {
  if (v) {
    return v.substring(v.lastIndexOf('.') + 1);
  }
  return v;
}

const statusMap: Record<string, string> = {
  PROPOSAL_STATUS_VOTING_PERIOD: 'VOTING',
  PROPOSAL_STATUS_PASSED: 'PASSED',
  PROPOSAL_STATUS_REJECTED: 'REJECTED',
};
const VOTE_LABEL: Record<string, string> = {
  VOTE_OPTION_YES: 'dialog.yes',
  VOTE_OPTION_NO: 'dialog.no',
  VOTE_OPTION_NO_WITH_VETO: 'dialog.veto',
  VOTE_OPTION_ABSTAIN: 'dialog.abstain',
};

const proposalInfo = ref();

function metaItem(metadata: string | undefined): { title: string; summary: string } {
  // Anyone can write this field, so it may be something else than JSON
  try {
    const { title, summary } = JSON.parse(metadata || '{}') || {};
    return { title: String(title || ''), summary: String(summary || '') };
  } catch {
    return { title: '', summary: '' };
  }
}
</script>
<template>
  <div class="bg-white dark:bg-base-200 rounded text-sm">
    <table class="w-full table-fixed hidden lg:!table">
      <tbody>
        <tr v-for="(item, index) in proposals?.proposals" :key="index">
          <td class="px-4 w-20">
            <label
              for="proposal-detail-modal"
              class="text-main text-base hover:text-indigo-400 cursor-pointer"
              @click="proposalInfo = item"
            >
              #{{ item?.proposal_id }}</label
            >
          </td>
          <td class="w-full">
            <div>
              <RouterLink
                :to="`/${chain.chainName}/gov/${item?.proposal_id}`"
                class="text-main text-base mb-1 block hover:text-indigo-400 truncate"
              >
                {{
                  item.title
                }} {{ item.content?.title  }}
              </RouterLink>
              <div
                v-if="item.content"
                class="bg-base-200 text-base-content/80 inline-block rounded-full px-2 py-[1px] text-xs mb-1"
              >
                {{ showType(item.content['@type']) }}<b v-if="item.more?.length"> +{{ item.more.length }}</b>
              </div>
            </div>
          </td>
          <td class="w-60">
            <ProposalProcess :pool="staking.pool" :tally="item.final_tally_result"></ProposalProcess>
          </td>
          <td class="w-36">
            <div class="pl-4">
              <div
                class="flex items-center"
                :class="
                  statusMap?.[item?.status] === 'PASSED'
                    ? 'text-yes'
                    : statusMap?.[item?.status] === 'REJECTED'
                    ? 'text-no'
                    : 'text-info'
                "
              >
                <div
                  class="w-1 h-1 rounded-full mr-2"
                  :class="
                    statusMap?.[item?.status] === 'PASSED'
                      ? 'bg-yes'
                      : statusMap?.[item?.status] === 'REJECTED'
                      ? 'bg-no'
                      : 'bg-info'
                  "
                ></div>
                <div class="text-xs">
                  {{ statusMap?.[item?.status] || item?.status }}
                </div>
              </div>
              <div
                class="truncate col-span-2 md:!col-span-1 text-xs text-base-content/70 text-right md:!flex md:!justify-start"
              >
                {{ format.toDay(item.voting_end_time, 'from') }}
              </div>
            </div>
          </td>

          <td v-if="statusMap?.[item?.status] === 'VOTING'" class="w-40">
            <div class="">
              <label
                class="btn btn-xs btn-primary rounded-sm"
                @click="
                  dialog.open('vote', {
                    proposal_id: item?.proposal_id, title: item?.title || item?.content?.title,
                  })
                "
              >
                {{ $t(VOTE_LABEL[item?.voterStatus || ''] || 'gov.btn_vote') }}
              </label>
            </div>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="lg:!hidden">
      <div v-for="(item, index) in proposals?.proposals" :key="index" class="px-4 py-4">
        <div class="text-main text-base mb-1 flex justify-between hover:text-indigo-400">
          <RouterLink :to="`/${chain.chainName}/gov/${item?.proposal_id}`" class="flex-1 w-0 truncate mr-4">{{
            item?.content?.title || item?.title || metaItem(item?.metadata)?.title
          }}</RouterLink>
          <label
            for="proposal-detail-modal"
            class="text-main text-base hover:text-indigo-400 cursor-pointer"
            @click="proposalInfo = item"
          >
            #{{ item?.proposal_id }}</label
          >
        </div>

        <div class="grid grid-cols-4 mt-2 mb-2">
          <div class="col-span-2">
            <div
              v-if="item.content"
              class="bg-base-200 text-base-content/80 inline-block rounded-full px-2 py-[1px] text-xs mb-1"
            >
              {{ showType(item.content['@type']) }}<b v-if="item.more?.length"> +{{ item.more.length }}</b>
            </div>
          </div>

          <div class="truncate text-xs text-base-content/70 flex items-center justify-end">
            {{ format.toDay(item.voting_end_time, 'from') }}
          </div>
        </div>

        <div>
          <ProposalProcess :pool="staking.pool" :tally="item.final_tally_result"></ProposalProcess>
        </div>

        <div class="mt-4" v-if="statusMap?.[item?.status] === 'VOTING'">
          <div class="flex justify-between">
            <div
              class="flex items-center"
              :class="
                statusMap?.[item?.status] === 'PASSED'
                  ? 'text-yes'
                  : statusMap?.[item?.status] === 'REJECTED'
                  ? 'text-no'
                  : 'text-info'
              "
            >
              <div
                class="w-1 h-1 rounded-full mr-2"
                :class="
                  statusMap?.[item?.status] === 'PASSED'
                    ? 'bg-yes'
                    : statusMap?.[item?.status] === 'REJECTED'
                    ? 'bg-no'
                    : 'bg-info'
                "
              ></div>
              <div class="text-xs flex items-center">
                {{ statusMap?.[item?.status] || item?.status }}
              </div>
            </div>
            <label
              class="btn btn-xs btn-primary rounded-sm"
              @click="
                dialog.open('vote', {
                  proposal_id: item?.proposal_id, title: item?.title || item?.content?.title,
                })
              "
            >
              {{ $t(VOTE_LABEL[item?.voterStatus || ''] || 'gov.btn_vote') }}</label
            >
          </div>
        </div>
      </div>
    </div>

    <input type="checkbox" id="proposal-detail-modal" class="modal-toggle" />
    <label for="proposal-detail-modal" class="modal">
      <label class="modal-box !w-11/12 !max-w-5xl" for="">
        <label for="proposal-detail-modal" class="btn btn-sm btn-circle absolute right-2 top-2">✕</label>
        <h3 class="font-bold text-lg">{{ $t('ui.description') }}</h3>
        <p class="py-4">
          <Component
            v-if="
              proposalInfo?.content?.description || proposalInfo?.summary || metaItem(proposalInfo?.metadata)?.summary
            "
            :is="
              select(
                proposalInfo?.content?.description ||
                  proposalInfo?.summary ||
                  metaItem(proposalInfo?.metadata)?.summary,
                'horizontal'
              )
            "
            :value="
              proposalInfo?.content?.description || proposalInfo?.summary || metaItem(proposalInfo?.metadata)?.summary
            "
          >
          </Component>
        </p>
      </label>
    </label>
  </div>
</template>
